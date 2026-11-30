import type { FormFieldValue } from "@/types/editor";

export async function extractPdfFormFields(bytes: Uint8Array): Promise<Record<string, FormFieldValue>> {
  const {
    PDFDocument,
    PDFTextField,
    PDFCheckBox,
    PDFRadioGroup,
    PDFDropdown,
  } = await import("@cantoo/pdf-lib");

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const fields = form.getFields();
  const result: Record<string, FormFieldValue> = {};

  for (const field of fields) {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      result[name] = {
        name,
        type: "text",
        value: field.getText() ?? "",
      };
    } else if (field instanceof PDFCheckBox) {
      result[name] = {
        name,
        type: "checkbox",
        value: field.isChecked(),
      };
    } else if (field instanceof PDFRadioGroup) {
      result[name] = {
        name,
        type: "radio",
        value: field.getSelected() ?? "",
        options: field.getOptions(),
      };
    } else if (field instanceof PDFDropdown) {
      const selected = field.getSelected();
      result[name] = {
        name,
        type: "dropdown",
        value: selected[0] ?? "",
        options: field.getOptions(),
      };
    }
  }

  return result;
}
