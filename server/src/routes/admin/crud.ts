import { Router } from "express";
import { z } from "zod";
import { audit } from "../../lib/audit.js";
import { ah, badRequest, forbidden, notFound, parse } from "../../lib/http.js";
import { VERIFICATION } from "../../lib/schemas.js";
import { delegate, RESOURCES, type ResourceDef } from "../../resources.js";

const router = Router();

const ListQuery = z.object({
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

function getDef(name: string): ResourceDef {
  // hasOwn: names like "constructor" must not resolve to inherited Object members.
  const def = Object.hasOwn(RESOURCES, name) ? RESOURCES[name] : undefined;
  if (!def) throw notFound(`Unknown resource "${name}"`);
  return def;
}

function canWrite(def: ResourceDef, role?: string) {
  return (def.writeRoles ?? ["ADMIN", "EDITOR"]).includes(role as "ADMIN");
}

/** Blocks publishing records that still contain seed placeholders ("EDIT ME"). */
function assertNoPlaceholders(data: Record<string, unknown>) {
  const live = data.isPublished === true || data.isVisible === true || data.status === "published" || data.status === "scheduled";
  if (!live) return;
  const bad = Object.entries(data).filter(([, v]) =>
    typeof v === "string" ? /EDIT ME/i.test(v) : Array.isArray(v) && v.some((x) => typeof x === "string" && /EDIT ME/i.test(x)),
  );
  if (bad.length) {
    throw badRequest("Replace the EDIT ME placeholders before publishing.", {
      fieldErrors: Object.fromEntries(bad.map(([k]) => [k, ["Still contains an EDIT ME placeholder"]])),
    });
  }
}

const titleOf = (r: Record<string, unknown>) => String(r.title ?? r.name ?? r.position ?? r.label ?? r.qualification ?? r.id).slice(0, 120);

router.get(
  "/:resource",
  ah(async (req, res) => {
    const def = getDef(String(req.params.resource));
    const q = parse(ListQuery, req.query);
    const where: Record<string, unknown> = {};
    if (q.search) where.OR = def.search.map((f) => ({ [f]: { contains: q.search, mode: "insensitive" } }));
    for (const f of def.filters ?? []) {
      const v = req.query[`filter.${f}`];
      if (typeof v !== "string" || v === "") continue;
      if (f.startsWith("is") && v !== "true" && v !== "false") throw badRequest(`Invalid value for filter "${f}"`);
      if (f === "verificationStatus" && !(VERIFICATION as readonly string[]).includes(v))
        throw badRequest(`Invalid value for filter "${f}"`);
      where[f] = v === "true" ? true : v === "false" ? false : v;
    }
    const m = delegate(def.model);
    const [items, total] = await Promise.all([
      m.findMany({ where, orderBy: def.orderBy, include: def.include, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      m.count({ where }),
    ]);
    res.json({ items, total, page: q.page, pageSize: q.pageSize });
  }),
);

router.get(
  "/:resource/:id",
  ah(async (req, res) => {
    const def = getDef(String(req.params.resource));
    const item = await delegate(def.model).findUnique({ where: { id: String(req.params.id) }, include: def.include });
    if (!item) throw notFound();
    res.json(item);
  }),
);

router.post(
  "/:resource/reorder",
  ah(async (req, res) => {
    const def = getDef(String(req.params.resource));
    if (!def.sortable) throw badRequest("This resource cannot be reordered");
    if (!canWrite(def, req.user?.role)) throw forbidden();
    const { ids } = parse(z.object({ ids: z.array(z.string().max(40)).min(1).max(500) }), req.body);
    const m = delegate(def.model);
    await Promise.all(ids.map((id, i) => m.update({ where: { id }, data: { sortOrder: i } })));
    await audit(req, "reorder", def.label, null, `${ids.length} items`);
    res.json({ ok: true });
  }),
);

router.post(
  "/:resource",
  ah(async (req, res) => {
    const def = getDef(String(req.params.resource));
    if (def.allowCreate === false || !def.schema) throw badRequest(`${def.label} records cannot be created here`);
    if (!canWrite(def, req.user?.role)) throw forbidden();
    let data = parse(def.schema, req.body) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- generic CRUD: the record shape comes from the resource's Zod schema
    const ctx = { req, existing: null };
    if (def.prepare) data = await def.prepare(data, ctx);
    assertNoPlaceholders(data);
    const created = await delegate(def.model).create({ data, include: def.include });
    if (def.afterSave) await def.afterSave(created, ctx);
    await audit(req, "create", def.label, created.id, titleOf(created));
    res.status(201).json(created);
  }),
);

router.put(
  "/:resource/:id",
  ah(async (req, res) => {
    const def = getDef(String(req.params.resource));
    const schema = def.updateSchema ?? def.schema;
    if (!schema) throw badRequest("Not editable");
    if (!canWrite(def, req.user?.role)) throw forbidden();
    const m = delegate(def.model);
    const existing = await m.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) throw notFound();
    let data = parse(schema, req.body) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- generic CRUD: the record shape comes from the resource's Zod schema
    const ctx = { req, existing };
    if (def.prepare) data = await def.prepare(data, ctx);
    assertNoPlaceholders(data);
    const updated = await m.update({ where: { id: existing.id }, data, include: def.include });
    if (def.afterSave) await def.afterSave(updated, ctx);
    await audit(req, "update", def.label, updated.id, titleOf(updated));
    res.json(updated);
  }),
);

router.delete(
  "/:resource/:id",
  ah(async (req, res) => {
    const def = getDef(String(req.params.resource));
    if (!canWrite(def, req.user?.role)) throw forbidden();
    const m = delegate(def.model);
    const existing = await m.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) throw notFound();
    await m.delete({ where: { id: existing.id } });
    await audit(req, "delete", def.label, existing.id, titleOf(existing));
    res.status(204).end();
  }),
);

export default router;
