import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  parseStatementFile,
  previewCell,
  suggestColumnMapping,
} from "@/lib/statement";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Could not read statement: invalid upload." },
      { status: 400 },
    );
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No statement file was provided." },
      { status: 400 },
    );
  }

  try {
    const parsed = await parseStatementFile(file);
    const preview = parsed.rows.slice(0, 10).map((row) => {
      const output: Record<string, string | number> = {};
      for (const column of parsed.columns) {
        output[column] = previewCell(row[column]);
      }
      return output;
    });
    return NextResponse.json({
      columns: parsed.columns,
      preview,
      suggestedMapping: suggestColumnMapping(parsed.columns),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not read statement: invalid file.",
      },
      { status: 400 },
    );
  }
}
