import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join, resolve } from "path";

export async function POST(request: NextRequest) {
  try {
    const data = await request.formData();
    const file: File | null = data.get('file') as unknown as File;
    
    if (!file) {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Save to agent/data
    // We are in frontend/app/api/upload/route.ts -> ../../../../agent/data
    // process.cwd() is usually the project root in Next.js (frontend/)
    const agentDataDir = resolve(process.cwd(), '../agent/data');
    
    await mkdir(agentDataDir, { recursive: true });
    const filePath = join(agentDataDir, file.name);
    
    await writeFile(filePath, buffer);
    console.log(`Saved file to ${filePath}`);
    
    return NextResponse.json({ success: true, filename: file.name });
  } catch (e: any) {
    console.error("Upload error:", e);
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
