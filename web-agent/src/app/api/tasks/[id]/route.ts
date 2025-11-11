import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 },
    );
  }

  const updates = await request.json();

  const { data, error } = await supabase
    .from("tasks")
    .update({
      title: updates.title ?? undefined,
      notes: updates.notes ?? undefined,
      status: updates.status ?? undefined,
      completed_at: updates.status === "done" ? new Date().toISOString() : undefined,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ task: data });
}
