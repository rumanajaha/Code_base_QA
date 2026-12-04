"""Read-only Cypher query validator for LLM-generated Neo4j queries."""

import re

FORBIDDEN_WRITE_WORDS = {
    "CREATE",
    "MERGE",
    "DELETE",
    "DETACH",
    "SET",
    "REMOVE",
    "DROP",
    "FOREACH",
    "LOAD",
    "CSV",
    "USING",
}

FORBIDDEN_PROC_WORDS = {
    "CALL",
    "APOC",
    "DBMS",
    "GDS",
    "DB",
}

ALL_FORBIDDEN_WORDS = FORBIDDEN_WRITE_WORDS | FORBIDDEN_PROC_WORDS
FORBIDDEN_WORD_RE = re.compile(
    r"\b(" + "|".join(sorted(ALL_FORBIDDEN_WORDS)) + r")\b",
    re.IGNORECASE,
)

FIRST_KEYWORD_RE = re.compile(
    r"^(?:OPTIONAL\s+MATCH|MATCH|WITH|UNWIND)\b",
    re.IGNORECASE,
)
RETURN_RE = re.compile(r"\bRETURN\b", re.IGNORECASE)
RETURN_ALIAS_RE = re.compile(
    r"\bRETURN\b.*\b(?:[Aa][Ss])\s+qualified_name\b",
    re.DOTALL,
)

PARAM_TOKEN_RE = re.compile(r"\$[A-Za-z0-9_]*")
LIMIT_WORD_RE = re.compile(r"\bLIMIT\b", re.IGNORECASE)
LIMIT_INT_RE = re.compile(r"\bLIMIT\s+(\d+)\b", re.IGNORECASE)
LIMIT_ARITH_RE = re.compile(r"\bLIMIT\s+\d+\s*[+\-*/%^]", re.IGNORECASE)

REL_BRACKET_RE = re.compile(r"(?:<-|-)\s*\[([^\]]*)\]\s*(?:->|-)")
REL_HOPS_RE = re.compile(
    r"\*\s*(?:(\d+)\s*\.\.\s*(\d+)|\.\.\s*(\d+)|(\d+))(?=\s*(?:\{|$))"
)
LABEL_GROUP_RE = re.compile(
    r":\s*((?:[A-Za-z_][A-Za-z0-9_]*|`[^`]*`)"
    r"(?:\s*[|&:]\s*(?:[A-Za-z_][A-Za-z0-9_]*|`[^`]*`))*)"
)
REL_TYPE_GROUP_RE = re.compile(
    r":\s*((?:[A-Za-z_][A-Za-z0-9_]*|`[^`]*`)"
    r"(?:\s*\|\s*:?\s*(?:[A-Za-z_][A-Za-z0-9_]*|`[^`]*`))*)"
)

ALLOWED_LABELS = {"Function", "Class", "File"}
ALLOWED_REL_TYPES = {"CALLS", "CONTAINS", "IMPORTS"}
MAX_QUERY_LENGTH = 1500

_CLAUSE_BOUNDARY_RE = re.compile(
    r"\b(?:OPTIONAL\s+MATCH|MATCH|WHERE|WITH|RETURN|UNWIND|ORDER\s+BY|SKIP|LIMIT|UNION)\b",
    re.IGNORECASE,
)
_NODE_REPO_BIND_RE = re.compile(r"\brepo_id\s*:\s*\$repo_id\b")
_ANY_REPO_BIND_RE = re.compile(r"\brepo_id\s*:\s*([^\s,}\)]+)")
_ANY_REPO_CMP_RE = re.compile(
    r"\.\s*repo_id\s*(?:=|<>|!=|\bIN\b)\s*([^\s,\)\]]+)",
    re.IGNORECASE,
)


def _scan_and_strip_literals(query: str) -> tuple[bool, str | None, str]:
    """Reject comments outside literals and build a scan copy without literal contents."""
    out: list[str] = []
    i = 0
    n = len(query)

    while i < n:
        ch = query[i]

        if ch in ("'", '"'):
            quote = ch
            out.append(quote)
            i += 1
            closed = False
            while i < n:
                curr = query[i]
                if curr == "\\":
                    # Skip escaped character (e.g. \' or \\) so it won't close early.
                    i += 2
                    continue
                if curr == quote:
                    out.append(quote)
                    i += 1
                    closed = True
                    break
                i += 1
            if not closed:
                return False, "Unclosed string literal", ""
            continue

        if ch == "`":
            out.append("`")
            i += 1
            closed = False
            while i < n:
                if query[i] == "`":
                    if i + 1 < n and query[i + 1] == "`":
                        i += 2
                        continue
                    out.append("`")
                    i += 1
                    closed = True
                    break
                i += 1
            if not closed:
                return False, "Unclosed backticked identifier", ""
            continue

        if ch == "/" and i + 1 < n and query[i + 1] in ("/", "*"):
            return False, "Comments ('//' or '/*') are not allowed", ""

        out.append(ch)
        i += 1

    return True, None, "".join(out)


def _strip_braced_maps(text: str) -> str:
    """Replace {...} map literals with {} so map keys are not mistaken for labels."""
    out: list[str] = []
    depth = 0
    for ch in text:
        if ch == "{":
            if depth == 0:
                out.append("{}")
            depth += 1
        elif ch == "}":
            if depth > 0:
                depth -= 1
        elif depth == 0:
            out.append(ch)
    return "".join(out)


def _check_forbidden_words(scan_copy: str) -> str | None:
    match = FORBIDDEN_WORD_RE.search(scan_copy)
    if not match:
        return None
    word = match.group(1)
    upper = word.upper()
    if upper in FORBIDDEN_WRITE_WORDS:
        return f"Write operation not allowed: {upper}"
    display = upper if upper == "CALL" else word.lower()
    return f"Procedure or keyword not allowed: {display}"


def _check_limit(scan_copy: str, max_limit: int) -> str | None:
    limit_positions = [m.start() for m in LIMIT_WORD_RE.finditer(scan_copy)]
    if not limit_positions:
        return f"Missing LIMIT (must be at most {max_limit})"

    if LIMIT_ARITH_RE.search(scan_copy):
        return "LIMIT must be a plain integer"

    int_matches = list(LIMIT_INT_RE.finditer(scan_copy))
    if len(int_matches) != len(limit_positions):
        return "LIMIT must be followed by an integer"

    for match in int_matches:
        value = int(match.group(1))
        if value < 1:
            return "LIMIT must be at least 1"
        if value > max_limit:
            return f"LIMIT must be at most {max_limit}"

    return None


def _check_relationship_hops(rel_body: str, max_hops: int) -> str | None:
    if "*" not in rel_body:
        return None
    if rel_body.count("*") > 1:
        return "Multiple '*' in relationship pattern are not allowed"

    match = REL_HOPS_RE.search(rel_body)
    if not match:
        return "Variable-length relationship must have an explicit upper bound"

    lower_str, upper_range_str, upper_only_str, exact_str = match.groups()
    upper = int(upper_range_str or upper_only_str or exact_str)

    if lower_str is not None and int(lower_str) > upper:
        return "Variable-length relationship lower bound exceeds upper bound"
    if upper > max_hops:
        return f"Variable-length relationship max hops is {max_hops}"

    return None


def _check_all_relationship_hops(scan_copy: str, max_hops: int) -> str | None:
    for rel_match in REL_BRACKET_RE.finditer(scan_copy):
        hop_error = _check_relationship_hops(rel_match.group(1), max_hops)
        if hop_error:
            return hop_error
    return None


def _extract_node_patterns_from_segment(segment: str) -> list[str]:
    """Extract top-level (...) node patterns from a MATCH pattern segment."""
    nodes: list[str] = []
    i = 0
    n = len(segment)
    bracket_depth = 0
    brace_depth = 0

    while i < n:
        ch = segment[i]
        if ch == "[" and brace_depth == 0:
            bracket_depth += 1
        elif ch == "]" and brace_depth == 0 and bracket_depth > 0:
            bracket_depth -= 1
        elif ch == "{" and bracket_depth == 0:
            brace_depth += 1
        elif ch == "}" and bracket_depth == 0 and brace_depth > 0:
            brace_depth -= 1
        elif ch == "(" and bracket_depth == 0 and brace_depth == 0:
            # Skip function/predicate calls like count(...) or toLower(...).
            prev_idx = i - 1
            while prev_idx >= 0 and segment[prev_idx].isspace():
                prev_idx -= 1
            is_call = prev_idx >= 0 and (
                segment[prev_idx].isalnum() or segment[prev_idx] in ("_", ".")
            )
            depth = 1
            start = i
            j = i + 1
            while j < n and depth > 0:
                if segment[j] == "(":
                    depth += 1
                elif segment[j] == ")":
                    depth -= 1
                j += 1
            if not is_call and depth == 0:
                nodes.append(segment[start:j])
                i = j
                continue
        i += 1

    return nodes


def _check_repo_scope(scan_copy: str) -> str | None:
    """Verify every node pattern binds {repo_id: $repo_id} and block literal repo_id filters."""
    for match in _ANY_REPO_BIND_RE.finditer(scan_copy):
        if match.group(1) != "$repo_id":
            return "repo_id must only be bound to $repo_id"
    for match in _ANY_REPO_CMP_RE.finditer(scan_copy):
        if match.group(1) != "$repo_id":
            return "repo_id must only be bound to $repo_id"

    # Collect every MATCH / OPTIONAL MATCH pattern segment across the query.
    clauses = list(_CLAUSE_BOUNDARY_RE.finditer(scan_copy))
    node_patterns: list[str] = []
    for idx, clause in enumerate(clauses):
        keyword = re.sub(r"\s+", " ", clause.group(0).upper())
        if keyword not in ("MATCH", "OPTIONAL MATCH"):
            continue
        seg_start = clause.end()
        seg_end = clauses[idx + 1].start() if idx + 1 < len(clauses) else len(scan_copy)
        node_patterns.extend(_extract_node_patterns_from_segment(scan_copy[seg_start:seg_end]))

    # Also inspect nodes immediately attached to any relationship outside MATCH (e.g. pattern comprehensions).
    for rel_match in REL_BRACKET_RE.finditer(scan_copy):
        after = scan_copy[rel_match.end():].lstrip()
        if after.startswith("("):
            after_nodes = _extract_node_patterns_from_segment(after)
            if after_nodes:
                node_patterns.append(after_nodes[0])
        before = scan_copy[:rel_match.start()].rstrip()
        if before.endswith(")"):
            depth = 0
            idx = len(before) - 1
            while idx >= 0:
                if before[idx] == ")":
                    depth += 1
                elif before[idx] == "(":
                    depth -= 1
                    if depth == 0:
                        node_patterns.append(before[idx:])
                        break
                idx -= 1

    if not node_patterns:
        return "Query must match at least one {repo_id: $repo_id} node pattern"

    for node in node_patterns:
        if not _NODE_REPO_BIND_RE.search(node):
            return "Every node pattern must include {repo_id: $repo_id}"

    return None


def _check_labels_and_relationships(scan_copy: str) -> str | None:
    for rel_match in REL_BRACKET_RE.finditer(scan_copy):
        rel_no_maps = _strip_braced_maps(rel_match.group(1))
        for type_match in REL_TYPE_GROUP_RE.finditer(rel_no_maps):
            raw_types = re.split(r"\s*\|\s*:?\s*", type_match.group(1))
            for rel_type in raw_types:
                if rel_type not in ALLOWED_REL_TYPES:
                    return f"Relationship type not allowed: {rel_type}"

    without_rels = REL_BRACKET_RE.sub(" ", scan_copy)
    without_maps = _strip_braced_maps(without_rels)

    for label_match in LABEL_GROUP_RE.finditer(without_maps):
        raw_labels = re.split(r"\s*[|&:]\s*", label_match.group(1))
        for label in raw_labels:
            if label not in ALLOWED_LABELS:
                return f"Label not allowed: {label}"

    return None


def validate_cypher(
    query: str,
    max_limit: int = 25,
    max_hops: int = 4,
) -> tuple[bool, str | None, str]:
    """Validate an LLM-generated Cypher query against read-only safety rules.

    Returns (ok, error_message, cleaned_query).
    """
    if not isinstance(query, str):
        return False, "Query must be a string", ""

    # 1. Strip whitespace, check length, allow one trailing semicolon.
    cleaned = query.strip()
    if not cleaned:
        return False, "Query must not be empty", ""
    if len(cleaned) > MAX_QUERY_LENGTH:
        return False, f"Query exceeds maximum length of {MAX_QUERY_LENGTH} characters", ""

    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].strip()
    if not cleaned:
        return False, "Query must not be empty", ""
    if ";" in cleaned:
        return False, "Multiple statements (';') are not allowed", ""

    # 2 & 3. Reject comments outside literals and build placeholder scan copy.
    ok, err, scan_copy = _scan_and_strip_literals(cleaned)
    if not ok:
        return False, err, ""

    # 4. Reject write operations and disallowed procedure namespaces.
    err = _check_forbidden_words(scan_copy)
    if err:
        return False, err, ""

    # 5. Require allowed starting clause and a RETURN clause.
    if not FIRST_KEYWORD_RE.match(scan_copy.lstrip()):
        return False, "Query must start with MATCH, OPTIONAL MATCH, WITH, or UNWIND", ""
    if not RETURN_RE.search(scan_copy):
        return False, "Query must contain RETURN", ""

    # 6. Require $repo_id, forbid other params, and enforce per-node repo scoping.
    params = PARAM_TOKEN_RE.findall(scan_copy)
    if "$repo_id" not in params:
        return False, "Missing $repo_id", ""
    other_params = [p for p in params if p != "$repo_id"]
    if other_params:
        return False, f"Only $repo_id parameter is allowed (found {other_params[0]})", ""
    err = _check_repo_scope(scan_copy)
    if err:
        return False, err, ""

    # 7. Require LIMIT <= max_limit.
    err = _check_limit(scan_copy, max_limit)
    if err:
        return False, err, ""

    # 8. Restrict variable-length relationship hop bounds.
    err = _check_all_relationship_hops(scan_copy, max_hops)
    if err:
        return False, err, ""

    # 9. Restrict node labels and relationship types.
    err = _check_labels_and_relationships(scan_copy)
    if err:
        return False, err, ""

    # 10. Require RETURN to alias a qualified_name column.
    if not RETURN_ALIAS_RE.search(scan_copy):
        return False, "RETURN must alias a column AS qualified_name", ""

    return True, None, cleaned
