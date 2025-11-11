import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ tasks: [] });
  }

  const snapshotId = request.nextUrl.searchParams.get("snapshotId");

  const query = supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });

  if (snapshotId) {
    query.eq("snapshot_id", snapshotId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ tasks: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  const payload = await request.json();
  const title = payload.title?.toString();

  if (!title) {
    return NextResponse.json({ error: "Task title is required." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      title,
      snapshot_id: payload.snapshotId ?? null,
      notes: payload.notes ?? null,
      status: payload.status ?? "pending",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ task: data });
}

