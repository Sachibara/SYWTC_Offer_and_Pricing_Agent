/**
 * trademarkSearch — preliminary USPTO knock-out search for proposed names.
 * Input:  { project_id: string, names: string[] }   (max 6 names per call)
 * Output: { records: TrademarkRecord[], project }
 * Records are stored on the project with source, date, conflicts, links and the disclaimer.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.59';
import { json, errorResponse, readBody, requireUser, getSecret, HttpError } from '../../shared/http.ts';
import { searchUspto, DEFAULT_USPTO_TMSEARCH_URL } from '../../shared/trademark.ts';

export default async function handler(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    await requireUser(base44);
    const { project_id, names } = await readBody(req);
    const list = [...new Set((Array.isArray(names) ? names : []).map((n: unknown) => String(n ?? '').trim()).filter(Boolean))].slice(0, 6);
    if (!project_id || !list.length) throw new HttpError(400, 'Choose at least one name to check.', 'bad_request');
    const project = await base44.entities.OfferProject.get(project_id).catch(() => null);
    if (!project) throw new HttpError(404, 'We could not find that offer project.', 'not_found');

    const url = getSecret('USPTO_TMSEARCH_URL') || DEFAULT_USPTO_TMSEARCH_URL;
    const records = [];
    for (const n of list) records.push(await searchUspto(n, fetch, url)); // sequential: be polite to USPTO

    const keep = (project.trademark_checks ?? []).filter((r: any) => !list.some((n) => n.toLowerCase() === String(r.name).toLowerCase()));
    const updated = await base44.entities.OfferProject.update(project_id, { trademark_checks: [...keep, ...records].slice(-40) });
    return json({ records, project: updated });
  } catch (e) {
    return errorResponse(e, 'The trademark search could not be completed right now. Please try again shortly.');
  }
}
