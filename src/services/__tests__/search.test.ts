import { describe, expect, it } from "vitest";

import { buildQueryPattern, findInlineTrigger, matchWordPrefixes } from "../search";

describe("inline query boundaries", () => {
    const pattern = buildQueryPattern("/", ["!!", "、"], true);

    it("uses the last explicit start and keeps custom triggers intact", () => {
        for (const prefix of ["", "note ", "\t", "正文　", "正文：", "/old，", "好！"]) {
            expect(findInlineTrigger(prefix + "/table", pattern)).toBe(prefix.length);
        }
        expect(findInlineTrigger("正文。!!note", pattern)).toBe(3);
        expect(findInlineTrigger("正文：、表", pattern)).toBe(3);
        expect(findInlineTrigger("！！open", buildQueryPattern("！！", ["！"], true))).toBe(0);
    });

    it("does not look back through prose, links or paths to start a new search", () => {
        for (const line of [
            "and/or",
            "2027/01/02",
            "收入/支出",
            "资料/表格",
            "https://例子/表",
            "../notes",
            "[text](/file)",
            "[[目录/表",
            "old /open note",
        ]) {
            expect(findInlineTrigger(line, pattern)).toBeNull();
        }
    });

    it("uses distinct words in order for a continued query", () => {
        const names = ["OpenNotes", "Open note", "Open daily note", "Note open"];
        expect(names.filter(matchWordPrefixes("op no"))).toEqual(["Open note", "Open daily note"]);
        expect(matchWordPrefixes("a b")("Table")).toBeNull();
    });

    it("highlights the next word even when its initial occurs in the previous one", () => {
        expect(matchWordPrefixes("Ins t")("Insert table")).toEqual([
            [0, 3],
            [7, 8],
        ]);
        expect(matchWordPrefixes("sea re")("Search and replace")).toEqual([
            [0, 3],
            [11, 13],
        ]);
    });
});

describe("buildQueryPattern", () => {
    describe("mainTrigger only", () => {
        it("should match mainTrigger at start and extract commandQuery", () => {
            const pattern = buildQueryPattern("/", [], false);
            const input = "/hello world";
            const match = input.match(pattern);
            expect(match).not.toBeNull();
            expect(match?.groups?.fullQuery).toBe("/hello world");
            expect(match?.groups?.commandQuery).toBe("hello world");
        });

        it("should not match if input does not start with mainTrigger", () => {
            const pattern = buildQueryPattern("/", [], false);
            const input = "hello /world";
            const match = input.match(pattern);
            expect(match).toBeNull();
        });

        it("should only match mainTrigger if useExtraTriggers is false", () => {
            const pattern = buildQueryPattern("/", ["!"], false);
            expect("/abc".match(pattern)?.groups?.commandQuery).toBe("abc");
            expect("!abc".match(pattern)).toBeNull();
        });

        it("does not open suggestions without an active trigger", () => {
            const pattern = buildQueryPattern("", ["!"], false);
            expect("!abc".match(pattern)).toBeNull();
            expect("".match(buildQueryPattern("", [""], true))).toBeNull();
        });
    });

    describe("extraTriggers", () => {
        it("should match extraTriggers if enabled", () => {
            const pattern = buildQueryPattern("/", ["!"], true);
            const input = "!foo";
            const match = input.match(pattern);
            expect(match).not.toBeNull();
            expect(match?.groups?.fullQuery).toBe("!foo");
            expect(match?.groups?.commandQuery).toBe("foo");
        });

        it("matches enabled extra triggers even when the main trigger is empty", () => {
            const pattern = buildQueryPattern("", ["!", "#"], true);
            const input1 = "!bar";
            const input2 = "#baz";
            expect(input1.match(pattern)?.groups?.commandQuery).toBe("bar");
            expect(input2.match(pattern)?.groups?.commandQuery).toBe("baz");
        });

        it("ignores a new extra trigger until it has a value", () => {
            const pattern = buildQueryPattern("/", [""], true);
            expect("abc".match(pattern)).toBeNull();
            expect("/abc".match(pattern)?.groups?.commandQuery).toBe("abc");
        });
    });

    describe("special and multi-character triggers", () => {
        it("should handle special character triggers", () => {
            const pattern = buildQueryPattern("*", ["?"], true);
            expect("*cmd".match(pattern)?.groups?.commandQuery).toBe("cmd");
            expect("?cmd".match(pattern)?.groups?.commandQuery).toBe("cmd");
        });

        it("should handle multi-character triggers", () => {
            const pattern = buildQueryPattern("//", ["!!"], true);
            expect("//foo".match(pattern)?.groups?.commandQuery).toBe("foo");
            expect("!!bar".match(pattern)?.groups?.commandQuery).toBe("bar");
        });

        it("should handle triggers with regex special characters", () => {
            const pattern = buildQueryPattern("$", ["^", "."], true);
            expect("$abc".match(pattern)?.groups?.commandQuery).toBe("abc");
            expect("^abc".match(pattern)?.groups?.commandQuery).toBe("abc");
            expect(".abc".match(pattern)?.groups?.commandQuery).toBe("abc");
        });

        it("should handle triggers with regex meta characters", () => {
            const pattern = buildQueryPattern(".*+?", ["^$[]"], true);
            expect(".*+?foo".match(pattern)?.groups?.commandQuery).toBe("foo");
            expect("^$[]bar".match(pattern)?.groups?.commandQuery).toBe("bar");
        });
    });

    describe("prefix relationship between triggers", () => {
        it("uses the first configured trigger when prefixes overlap", () => {
            const pattern = buildQueryPattern("/", ["//"], true);
            expect("//cmd".match(pattern)?.groups?.commandQuery).toBe("/cmd");
            const pattern2 = buildQueryPattern("//", ["/"], true);
            expect("//cmd".match(pattern2)?.groups?.commandQuery).toBe("cmd");
        });
    });

    describe("unicode triggers", () => {
        it("should match Unicode triggers", () => {
            const pattern = buildQueryPattern("😀", ["测试"], true);
            expect("😀hello".match(pattern)?.groups?.commandQuery).toBe("hello");
            expect("测试命令".match(pattern)?.groups?.commandQuery).toBe("命令");
        });
    });

    describe("edge and error cases", () => {
        it("should match only at the start of the string", () => {
            const pattern = buildQueryPattern("/", [], false);
            expect(" /notmatch".match(pattern)).toBeNull();
            expect("foo/bar".match(pattern)).toBeNull();
        });

        it("should not match empty string", () => {
            const pattern = buildQueryPattern("/", [], false);
            expect("".match(pattern)).toBeNull();
        });

        it("should not throw on null or undefined input", () => {
            const pattern = buildQueryPattern("/", [], false);
            expect(() => "".match(pattern)).not.toThrow();
            expect(() => (null as any)?.match(pattern)).not.toThrow();
            expect(() => (undefined as any)?.match(pattern)).not.toThrow();
        });
    });

    describe("commandQuery content", () => {
        it("should match empty commandQuery if only trigger present", () => {
            const pattern = buildQueryPattern("/", [], false);
            const match = "/".match(pattern);
            expect(match).not.toBeNull();
            expect(match?.groups?.commandQuery).toBe("");
        });

        it("should extract commandQuery with special characters", () => {
            const pattern = buildQueryPattern("/", [], false);
            expect("/!@#".match(pattern)?.groups?.commandQuery).toBe("!@#");
        });

        it("should match commandQuery that is only spaces", () => {
            const pattern = buildQueryPattern("/", [], false);
            const match = "/   ".match(pattern);
            expect(match).not.toBeNull();
            expect(match?.groups?.commandQuery).toBe("   ");
        });
    });
});
