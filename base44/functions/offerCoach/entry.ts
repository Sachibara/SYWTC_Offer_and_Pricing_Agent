/**
 * offerCoach — one conversational turn with the SYWTC Offer & Pricing Coach.
 * Input:  { project_id: string, message: string }
 * Output: { project, reply, citations, warnings }
 * Security: the project is loaded with the CALLER's permissions (RLS), so clients can only coach
 * their own projects. Book passages are read with the service role and never returned in full.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireUser, invokeJson, HttpError } from '../../shared/http.ts';
import { loadIndex } from '../../shared/kb.ts';
import { search, formatEvidence, citationsFrom } from '../../shared/retrieval.ts';
import { computePricing, parseMoney, enforceFloor } from '../../shared/pricing.ts';
import { buildOfferPrompt, COACH_RESPONSE_SCHEMA, retrievalQuery, mergeUpdates, dedupeNames } from '../../shared/offer_coach.ts';
import { coachVoiceExamples } from '../../shared/voice.ts';

export default async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    await requireUser(base44);
    const { project_id, message } = await readBody(req);
    if (!project_id || typeof message !== 'string' || !message.trim()) throw new HttpError(400, 'Please type or say something for your coach.', 'bad_request');
    if (message.length > 12000) throw new HttpError(400, 'That message is too long — please trim it under 12,000 characters.', 'too_long');

    const project = await base44.entities.OfferProject.get(project_id).catch(() => null);
    if (!project) throw new HttpError(404, 'We could not find that offer project.', 'not_found');

    // Retrieval (RAG) over the admin-loaded books
    const index = await loadIndex(base44);
    const hits = search(index, retrievalQuery(project, message), 6, { sourceTypes: ['book'], boostSections: /Designing|Assembl|Choosing The Services|Basics of Sales|Converting|Pitching/i });
    const voiceHits = search(index, message, 3, { sourceTypes: ['founder_voice'] });

    const bp = project.business_profile ?? {};
    const pricing = computePricing({ costToDeliver: bp.cost_to_deliver, targetMargin: bp.target_margin, clientResultValue: parseMoney(bp.client_result_value) });

    const prompt = buildOfferPrompt({ project, userMessage: message, evidence: formatEvidence(hits), pricing, voiceExamples: coachVoiceExamples(voiceHits) });
    const out = await invokeJson(base44, { prompt, response_json_schema: COACH_RESPONSE_SCHEMA });

    // Merge state
    const business_profile = mergeUpdates(bp, out.profile_updates);
    const pricingAfter = computePricing({ costToDeliver: business_profile.cost_to_deliver, targetMargin: business_profile.target_margin, clientResultValue: parseMoney(business_profile.client_result_value) });
    const offer = mergeUpdates(project.offer, out.offer_updates);
    const warnings: string[] = [];
    if (offer.pricing) {
      const { tiers, warnings: w } = enforceFloor(offer.pricing.tiers ?? [], pricingAfter.minimumViablePrice);
      offer.pricing = { ...offer.pricing, tiers, math: pricingAfter };
      if (typeof offer.pricing.recommended_price === 'number' && pricingAfter.minimumViablePrice && offer.pricing.recommended_price < pricingAfter.minimumViablePrice) {
        w.push(`The recommended price was below your minimum viable price ($${pricingAfter.minimumViablePrice.toLocaleString()}).`);
        offer.pricing.recommended_price = pricingAfter.minimumViablePrice;
      }
      warnings.push(...w);
    }
    const citations = citationsFrom(hits, out.sources_used ?? []);
    const now = new Date().toISOString();
    const messages = [
      ...(project.messages ?? []),
      { role: 'user', content: message, at: now },
      { role: 'assistant', content: out.reply + (warnings.length ? `\n\n> ⚠️ ${warnings.join('\n> ⚠️ ')}` : ''), at: now, citations },
    ].slice(-200);

    const updated = await base44.entities.OfferProject.update(project_id, {
      stage: out.stage ?? project.stage,
      business_profile, offer,
      name_options: dedupeNames(project.name_options, out.name_options, now),
      suggested_replies: (out.suggested_replies ?? []).slice(0, 4),
      messages,
      title: project.title === 'New offer' && offer.name ? offer.name : project.title,
    });
    return json({ project: updated, reply: out.reply, citations, warnings });
  } catch (e) {
    return errorResponse(e, 'Your coach hit a snag answering that. Please try again in a moment.');
  }
}
