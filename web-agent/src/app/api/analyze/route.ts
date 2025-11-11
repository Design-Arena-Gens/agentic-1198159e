import { NextRequest, NextResponse } from "next/server";
import { analyzePage } from "@/lib/analyze-page";
import { getSupabaseAdmin } from "@/lib/supabase/server";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36";

type Payload = {
  url?: string;
  goal?: string;
};

export async function POST(request: NextRequest) {
  const { url, goal }: Payload = await request.json();

  if (!url) {
    return NextResponse.json({ error: "URL is required." }, { status: 400 });
  }

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Unable to fetch page. Status: ${response.status}` },
        { status: 502 },
      );
    }

    const html = await response.text();
    const analysis = analyzePage(html, url);

    const supabase = getSupabaseAdmin();
    let snapshotId: string | null = null;

    if (supabase) {
      const { data, error } = await supabase
        .from("page_snapshots")
        .insert({
          url,
          goal: goal ?? null,
          title: analysis.title,
          summary: analysis.summary,
          excerpt: analysis.excerpt,
          headings: analysis.headings,
          actions: analysis.actions,
          links: analysis.links,
        })
        .select("id")
        .single();

      if (!error && data) {
        snapshotId = data.id;
      }
    }

    return NextResponse.json({
      snapshotId,
      analysis,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to analyze page." }, { status: 500 });
  }
}

