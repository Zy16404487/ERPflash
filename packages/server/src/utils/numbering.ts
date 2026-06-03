import dayjs from "dayjs";
import db from "../config/database";

export async function generateDocumentNo(
  companyId: string,
  prefix: string,
  date: Date = new Date()
): Promise<string> {
  const dateStr = dayjs(date).format("YYYYMMDD");

  const result = await db.transaction(async (trx) => {
    const row = await trx("document_sequences")
      .where({ company_id: companyId, prefix, date: dateStr })
      .select("current_seq")
      .forUpdate()
      .first();

    let seq: number;
    if (row) {
      seq = row.current_seq + 1;
      await trx("document_sequences")
        .where({ company_id: companyId, prefix, date: dateStr })
        .update({ current_seq: seq });
    } else {
      seq = 1;
      await trx("document_sequences").insert({
        company_id: companyId,
        prefix,
        date: dateStr,
        current_seq: 1,
      });
    }

    return `${prefix}-${dateStr}-${String(seq).padStart(4, "0")}`;
  });

  return result;
}
