import "server-only";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream } from "pdf-lib";

const blocked = new Set([
  "JavaScript",
  "JS",
  "Launch",
  "EmbeddedFiles",
  "EmbeddedFile",
  "EF",
  "RichMedia",
  "XFA",
  "SubmitForm",
  "ImportData",
]);

// Inspect parsed names, including those inside compressed object streams.
// Keep the original bytes for download and never execute document actions.
export async function validatePdf(bytes: Buffer) {
  if (
    !/^%PDF-(1\.\d|2\.0)\s/.test(bytes.subarray(0, 10).toString("latin1")) ||
    !/%%EOF\s*$/.test(bytes.subarray(-1024).toString("latin1"))
  )
    return false;
  const doc = await PDFDocument.load(bytes, {
    throwOnInvalidObject: true,
    updateMetadata: false,
  });
  const objects = doc.context.enumerateIndirectObjects().map(([, obj]) => obj);
  while (objects.length) {
    const obj = objects.pop();
    if (obj instanceof PDFName && blocked.has(obj.decodeText())) return false;
    if (obj instanceof PDFStream) objects.push(obj.dict);
    if (obj instanceof PDFDict) {
      for (const [key, value] of obj.entries()) objects.push(key, value);
    }
    if (obj instanceof PDFArray) {
      for (const item of obj.asArray()) objects.push(item);
    }
  }
  return doc.getPageCount() > 0;
}
