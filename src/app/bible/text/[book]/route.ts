// The Bible's text, a file to a book: /bible/text/john.json. Written once when the app is
// built, so the phone app carries the whole Bible with it. books.json names them all.

import { BOOKS, bookOf } from "@/lib/bibleBooks";
import { bookVerses } from "@/lib/dra";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return ["books", ...BOOKS.map((b) => b.slug)].map((name) => ({ book: `${name}.json` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ book: string }> }) {
  const name = (await params).book.replace(/\.json$/, "");
  if (name === "books") return Response.json(BOOKS.map((b) => b.slug));
  const book = bookOf(name);
  return book ? Response.json(bookVerses(book.name)) : new Response("No such book", { status: 404 });
}
