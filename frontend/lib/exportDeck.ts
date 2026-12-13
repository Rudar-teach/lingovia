export function downloadFlashcardDeck(
  rows: { front: string; back: string; tag?: string }[],
  courseName: string,
  format: "csv" | "anki" = "csv",
) {
  const sep = format === "anki" ? "\t" : ",";
  const escapeCsv = (v: string) =>
    format === "anki"
      ? v.replace(/[\t\r\n]+/g, " ")
      : `"${v.replace(/"/g, '""')}"`;

  const header = format === "anki" ? "#separator:tab\n#html:false\n" : "Front,Back,Tag\n";
  const body = rows
    .map((r) => [escapeCsv(r.front), escapeCsv(r.back), escapeCsv(r.tag || courseName)].join(sep))
    .join("\n");

  const blob = new Blob([header + body], {
    type: format === "anki" ? "text/tab-separated-values;charset=utf-8" : "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lingovia-${courseName.toLowerCase().replace(/\s+/g, "-")}.${format === "anki" ? "txt" : "csv"}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
