import { FastifyInstance } from "fastify";
import { authMiddleware } from "../middleware/auth";
import { Contact } from "../models/Contact";
import { normalizePhone, toBool } from "../utils/phone";
import multipart from "@fastify/multipart";
import { parse } from "csv-parse/sync";
import ExcelJS from "exceljs";

export default async function contactsRoutes(app: FastifyInstance) {
  // S'assurer que multipart est enregistré une seule fois
  if (!(app as any).hasMultipart) {
    await app.register(multipart, {
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    });
    (app as any).hasMultipart = true;
  }

  // =========================
  // CREATE (upsert par phone)
  // POST /api/contacts
  // =========================
  app.post("/", { preHandler: [authMiddleware] }, async (req, reply) => {
    const { name, phone, tags = [], country } = req.body as any;
    const user = (req as any).user;

    const norm = normalizePhone(phone, country);
    if (!norm.e164) return reply.code(400).send({ error: "Numéro invalide" });

    const $set: any = { name, country: norm.country || country };
    const $addToSet: any = {
      tags: {
        $each: (tags || []).map((t: string) => t.trim()).filter(Boolean),
      },
    };

    const contact = await Contact.findOneAndUpdate(
      { company: user.company._id, phone: norm.e164 },
      {
        $set,
        $addToSet,
        $setOnInsert: { company: user.company._id, phone: norm.e164 },
      },
      { new: true, upsert: true }
    );

    return reply.send({ contact });
  });

  // ======================================
  // LIST + recherche + pagination simple
  // GET /api/contacts?page=&limit=&search=&tag=
  // ======================================
  app.get("/", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const { page = "1", limit = "20", search = "", tag } = req.query as any;

    const p = Math.max(parseInt(page as string, 10) || 1, 1);
    const l = Math.min(Math.max(parseInt(limit as string, 10) || 20, 1), 200);

    const q: any = { company: user.company._id };
    if (search)
      q.$or = [
        { name: new RegExp(search, "i") },
        { phone: new RegExp(search) },
      ];
    if (tag) q.tags = tag;

    const [items, total] = await Promise.all([
      Contact.find(q)
        .sort({ createdAt: -1 })
        .skip((p - 1) * l)
        .limit(l),
      Contact.countDocuments(q),
    ]);

    return reply.send({ page: p, limit: l, total, items });
  });

  // =========================
  // UPDATE
  // PATCH /api/contacts/:id
  // =========================
  app.patch("/:id", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const { id } = req.params as any;
    const { name, phone, tags, country, optOut } = req.body as any;

    const update: any = {};
    if (name !== undefined) update.name = name;
    if (optOut !== undefined) update.optOut = toBool(optOut);
    if (tags)
      update.tags = (tags as string[]).map((t) => t.trim()).filter(Boolean);
    if (phone) {
      const norm = normalizePhone(phone, country);
      if (!norm.e164) return reply.code(400).send({ error: "Numéro invalide" });
      update.phone = norm.e164;
      if (norm.country) update.country = norm.country;
    }

    const updated = await Contact.findOneAndUpdate(
      { _id: id, company: user.company._id },
      { $set: update },
      { new: true }
    );

    if (!updated) return reply.code(404).send({ error: "Contact introuvable" });
    return reply.send({ contact: updated });
  });

  // =========================
  // DELETE
  // DELETE /api/contacts/:id
  // =========================
  app.delete("/:id", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const { id } = req.params as any;

    const deleted = await Contact.findOneAndDelete({
      _id: id,
      company: user.company._id,
    });

    if (!deleted) return reply.code(404).send({ error: "Contact introuvable" });
    return reply.code(200).send({ ok: true }); // <- JSON 200 (éviter 204)
  });

  // =================================
  // OPT-OUT/OPT-IN par numéro (phone)
  // POST /api/contacts/opt
  // =================================
  app.post("/opt", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const { phone, optOut, country } = req.body as any;

    const norm = normalizePhone(phone, country);
    if (!norm.e164) return reply.code(400).send({ error: "Numéro invalide" });

    const updated = await Contact.findOneAndUpdate(
      { company: user.company._id, phone: norm.e164 },
      { $set: { optOut: toBool(optOut) } },
      { new: true }
    );

    return reply.send({ contact: updated });
  });

  // =========================
  // IMPORT CSV/Excel
  // POST /api/contacts/import (form-data: file)
  // =========================
  app.post("/import", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: "Fichier manquant" });

    const chunks: Buffer[] = [];
    for await (const part of file.file) chunks.push(Buffer.from(part));
    const buf = Buffer.concat(chunks);
    const filename = file.filename.toLowerCase();

    type Row = {
      name?: string;
      phone: string;
      tags?: string;
      country?: string;
      optOut?: any;
    };

    let rows: Row[] = [];

    if (filename.endsWith(".csv")) {
      const text = buf.toString("utf8");
      rows = parse(text, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as Row[];
    } else if (filename.endsWith(".xlsx")) {
      const wb = new ExcelJS.Workbook();
      await (wb.xlsx as any).load(Buffer.from(buf));

      const ws = wb.worksheets[0];
      const header: string[] = ws.getRow(1).values as any;
      for (let i = 2; i <= ws.rowCount; i++) {
        const r = ws.getRow(i).values as any[];
        const row: any = {};
        header.forEach((h, idx) => {
          if (!h) return;
          row[String(h).trim()] = r[idx];
        });
        if (Object.keys(row).length) rows.push(row as Row);
      }
    } else {
      return reply
        .code(400)
        .send({ error: "Format non supporté (CSV ou XLSX uniquement)" });
    }

    let created = 0,
      updated = 0,
      invalid = 0;

    for (const r of rows) {
      const norm = normalizePhone(r.phone, r.country);
      if (!norm.e164) {
        invalid++;
        continue;
      }

      const tagArr = (r.tags ? String(r.tags).split(",") : [])
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await Contact.updateOne(
        { company: user.company._id, phone: norm.e164 },
        {
          $set: {
            name: r.name,
            country: norm.country || r.country,
            optOut: toBool(r.optOut),
          },
          $addToSet: { tags: { $each: tagArr } },
        },
        { upsert: true }
      );

      if (res.upsertedCount && res.upsertedCount > 0) created++;
      else if (res.modifiedCount && res.modifiedCount > 0) updated++;
    }

    return reply.send({
      summary: { created, updated, invalid, total: rows.length },
    });
  });

  // =========================
  // TAGS distincts (avec compte)
  // GET /api/contacts/tags
  // =========================
  app.get("/tags", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;

    const rows = await Contact.aggregate([
      { $match: { company: user.company._id } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $project: { _id: 0, tag: "$_id", count: 1 } },
      { $sort: { tag: 1 } },
    ]);

    return reply.send({ items: rows });
  });

  // =========================
  // STATS par tag
  // GET /api/contacts/stats/by-tag?from=&to=&search=
  // =========================
  app.get("/stats/by-tag", { preHandler: [authMiddleware] }, async (req, reply) => {
    const user = (req as any).user;
    const { from, to, search } = req.query as {
      from?: string;
      to?: string;
      search?: string;
    };

    const match: any = { company: user.company._id };

    if (from || to) {
      match.createdAt = {};
      if (from) match.createdAt.$gte = new Date(from);
      if (to) match.createdAt.$lte = new Date(to);
    }

    if (search && search.trim()) {
      match.$or = [
        { name: new RegExp(search.trim(), "i") },
        { phone: new RegExp(search.trim()) },
      ];
    }

    const byTag = await Contact.aggregate([
      { $match: match },
      {
        $facet: {
          tagged: [
            { $match: { tags: { $exists: true, $ne: [] } } },
            { $unwind: "$tags" },
            {
              $group: {
                _id: "$tags",
                total: { $sum: 1 },
                optOut: { $sum: { $cond: ["$optOut", 1, 0] } },
              },
            },
            {
              $project: {
                _id: 0,
                tag: "$_id",
                total: 1,
                optOut: 1,
                active: { $subtract: ["$total", "$optOut"] },
              },
            },
            { $sort: { tag: 1 } },
          ],
          untagged: [
            {
              $match: {
                $or: [{ tags: { $exists: false } }, { tags: { $size: 0 } }],
              },
            },
            {
              $group: {
                _id: "__untagged",
                total: { $sum: 1 },
                optOut: { $sum: { $cond: ["$optOut", 1, 0] } },
              },
            },
            {
              $project: {
                _id: 0,
                tag: "$_untagged",
                total: 1,
                optOut: 1,
                active: { $subtract: ["$total", "$optOut"] },
              },
            },
          ],
          summary: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                optOut: { $sum: { $cond: ["$optOut", 1, 0] } },
                tagged: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ifNull: ["$tags", []] },
                          { $gt: [{ $size: { $ifNull: ["$tags", []] } }, 0] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                total: 1,
                optOut: 1,
                tagged: 1,
                untagged: { $subtract: ["$total", "$tagged"] },
              },
            },
          ],
        },
      },
      {
        $project: {
          items: { $concatArrays: ["$tagged", "$untagged"] },
          summary: { $arrayElemAt: ["$summary", 0] },
        },
      },
    ]);

    const result = byTag[0] || {
      items: [],
      summary: { total: 0, optOut: 0, tagged: 0, untagged: 0 },
    };
    return reply.send(result);
  });
}
