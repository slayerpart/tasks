import { describe, expect, it } from "vitest";
import { withoutLineBreaks } from "./TitleInput.tsx";

describe("withoutLineBreaks", () => {
  it("turns each line break, with the spaces around it, into one space", () => {
    expect(withoutLineBreaks("Milk\nBread")).toBe("Milk Bread");
    expect(withoutLineBreaks("Milk  \r\n\n  Bread")).toBe("Milk Bread");
  });

  it("keeps a title without line breaks as it is", () => {
    expect(withoutLineBreaks("  Milk  and  bread ")).toBe("  Milk  and  bread ");
  });
});
