import crypto from 'node:crypto';
import {
  Column,
  getTableColumns,
  getTableName,
  is,
  Param,
  SQL,
  Table,
} from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';

type Row = Record<string, any>;
type TableRowsMap = Map<string, Row[]>;
type JoinedContext = Map<string, Row | null>;

interface TableMeta {
  table: any;
  name: string;
  columnsByProp: Record<string, any>;
  propByDbName: Map<string, string>;
  uniqueGroups: string[][];
}

interface SqlToken {
  kind: 'text' | 'col' | 'val' | 'lparen' | 'rparen' | 'and' | 'or' | 'not';
  text?: string;
  col?: { tableName: string; prop: string; dbName: string };
  val?: any;
}

const tableMetaCache = new WeakMap<object, TableMeta>();

function cloneRow(row: Row): Row {
  const copy: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) {
      copy[k] = new Date(v.getTime());
    } else if (Array.isArray(v)) {
      copy[k] = v.map((item) => (item instanceof Date ? new Date(item.getTime()) : item && typeof item === 'object' ? { ...item } : item));
    } else if (v && typeof v === 'object') {
      copy[k] = { ...v };
    } else {
      copy[k] = v;
    }
  }
  return copy;
}

function getTableMeta(table: any): TableMeta {
  const cached = tableMetaCache.get(table);
  if (cached) return cached;

  const name = getTableName(table);
  const columnsByProp = getTableColumns(table) as Record<string, any>;
  const propByDbName = new Map<string, string>();
  const uniqueGroups: string[][] = [];

  for (const [prop, col] of Object.entries(columnsByProp)) {
    propByDbName.set(col.name, prop);
    if (col.primary || col.isUnique) {
      uniqueGroups.push([prop]);
    }
  }

  try {
    const config = getTableConfig(table as PgTable);
    for (const idx of config.indexes ?? []) {
      if (idx.config?.unique) {
        const props = (idx.config.columns ?? [])
          .map((c: any) => c?.name && propByDbName.get(c.name))
          .filter(Boolean) as string[];
        if (props.length > 0) uniqueGroups.push(props);
      }
    }
    for (const uc of config.uniqueConstraints ?? []) {
      const props = (uc.columns ?? [])
        .map((c: any) => c?.name && propByDbName.get(c.name))
        .filter(Boolean) as string[];
      if (props.length > 0) uniqueGroups.push(props);
    }
    for (const pk of config.primaryKeys ?? []) {
      const props = (pk.columns ?? [])
        .map((c: any) => c?.name && propByDbName.get(c.name))
        .filter(Boolean) as string[];
      if (props.length > 0) uniqueGroups.push(props);
    }
  } catch {
    // Fallback to column-level unique/primary flags only
  }

  // Deduplicate unique groups
  const seen = new Set<string>();
  const dedupedGroups = uniqueGroups.filter((grp) => {
    const key = [...grp].sort().join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const meta: TableMeta = {
    table,
    name,
    columnsByProp,
    propByDbName,
    uniqueGroups: dedupedGroups,
  };
  tableMetaCache.set(table, meta);
  return meta;
}

function getColumnRef(col: any): { tableName: string; prop: string; dbName: string } {
  const meta = getTableMeta(col.table);
  const prop = meta.propByDbName.get(col.name) ?? col.name;
  return { tableName: meta.name, prop, dbName: col.name };
}

function flattenSqlChunks(expr: any, out: SqlToken[] = []): SqlToken[] {
  if (!expr) return out;

  if (is(expr, SQL)) {
    for (const chunk of (expr as any).queryChunks ?? []) {
      flattenSqlChunks(chunk, out);
    }
    return out;
  }

  if (is(expr, Column)) {
    out.push({ kind: 'col', col: getColumnRef(expr) });
    return out;
  }

  if (is(expr, Param)) {
    const param = expr as any;
    let val = param.value;
    if (param.encoder && val !== null && val !== undefined) {
      // Keep JS types intact for dates/booleans/arrays/numbers
      val = param.value;
    }
    out.push({ kind: 'val', val });
    return out;
  }

  if (Array.isArray(expr)) {
    // inArray / notInArray passes an array of Param nodes (e.g., [Param('A'), Param('B')])
    if (expr.length > 0 && expr.every((item) => is(item, Param))) {
      out.push({ kind: 'val', val: expr.map((item: any) => item.value) });
      return out;
    }
    const hasDrizzleNodes = expr.some(
      (item) => is(item, SQL) || is(item, Column) || is(item, Param),
    );
    if (hasDrizzleNodes) {
      for (const item of expr) flattenSqlChunks(item, out);
    } else {
      out.push({ kind: 'val', val: expr });
    }
    return out;
  }

  // StringChunk object with `.value: string[]`
  if (typeof expr === 'object' && Array.isArray(expr.value) && expr.value.every((v: any) => typeof v === 'string')) {
    const raw = expr.value.join('');
    tokenizeSqlText(raw, out);
    return out;
  }

  // Raw JS string/number/boolean passed directly as a parameter (e.g., ilike/like)
  out.push({ kind: 'val', val: expr });
  return out;
}

function tokenizeSqlText(raw: string, out: SqlToken[]): void {
  // Split out parens while keeping operators/keywords recognizable
  const parts = raw.split(/(\(|\))/).filter((p) => p.length > 0);
  for (const part of parts) {
    if (part === '(') {
      out.push({ kind: 'lparen' });
    } else if (part === ')') {
      out.push({ kind: 'rparen' });
    } else {
      // Split standalone logical keywords and/or/not surrounded by whitespace/boundaries
      const regex = /\b(and|or|not)\b/gi;
      let lastIdx = 0;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(part)) !== null) {
        const kw = m[1].toLowerCase();
        if (kw === 'not') {
          const beforeFull = part.slice(0, m.index).trimEnd().toLowerCase();
          const after = part.slice(m.index + m[0].length).trimStart().toLowerCase();
          if (
            beforeFull.endsWith('is') ||
            after.startsWith('in') ||
            after.startsWith('like') ||
            after.startsWith('ilike') ||
            after.startsWith('null')
          ) {
            continue;
          }
        }
        const before = part.slice(lastIdx, m.index).trim();
        if (before) {
          out.push({ kind: 'text', text: before.toLowerCase() });
        }
        out.push({ kind: kw as 'and' | 'or' | 'not' });
        lastIdx = m.index + m[0].length;
      }
      const tail = part.slice(lastIdx).trim();
      if (tail) {
        out.push({ kind: 'text', text: tail.toLowerCase() });
      }
    }
  }
}

function readColValue(ctx: JoinedContext, col: { tableName: string; prop: string; dbName: string }): any {
  const row = ctx.get(col.tableName);
  if (!row) return undefined;
  return row[col.prop];
}

function normalizeComparable(v: any): any {
  if (v instanceof Date) return v.getTime();
  return v;
}

function valuesEqual(a: any, b: any): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return normalizeComparable(a) === normalizeComparable(b);
}

function likeMatch(value: any, pattern: any, caseInsensitive: boolean): boolean {
  if (value === null || value === undefined || typeof pattern !== 'string') return false;
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regexStr = '^' + escaped.replace(/%/g, '.*').replace(/_/g, '.') + '$';
  return new RegExp(regexStr, caseInsensitive ? 'is' : 's').test(String(value));
}

function sqlToPlainString(expr: any): string {
  if (!expr) return '';
  if (is(expr, SQL)) {
    return ((expr as any).queryChunks ?? []).map(sqlToPlainString).join('');
  }
  if (is(expr, Column)) {
    return (expr as any).name;
  }
  if (is(expr, Param)) {
    return String((expr as any).value ?? '');
  }
  if (typeof expr === 'object' && Array.isArray(expr.value)) {
    return expr.value.join('');
  }
  return String(expr);
}

function evalCondition(whereExpr: any, ctx: JoinedContext): boolean {
  if (!whereExpr) return true;
  const tokens = flattenSqlChunks(whereExpr);
  if (tokens.length === 0) return true;

  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr(): boolean {
    let left = parseAnd();
    while (peek()?.kind === 'or') {
      consume();
      const right = parseAnd();
      left = left || right;
    }
    return left;
  }

  function parseAnd(): boolean {
    let left = parseUnary();
    while (peek()?.kind === 'and') {
      consume();
      const right = parseUnary();
      left = left && right;
    }
    return left;
  }

  function parseUnary(): boolean {
    const t = peek();
    if (!t) return true;

    if (t.kind === 'not') {
      consume();
      return !parseUnary();
    }

    if (t.kind === 'lparen') {
      consume();
      const val = parseOr();
      if (peek()?.kind === 'rparen') consume();
      return val;
    }

    if (t.kind === 'col') {
      const leftCol = consume().col!;
      const leftVal = readColValue(ctx, leftCol);
      const opTok = peek();

      if (!opTok || opTok.kind === 'and' || opTok.kind === 'or' || opTok.kind === 'rparen') {
        return Boolean(leftVal);
      }

      if (opTok.kind === 'text') {
        const op = consume().text!.replace(/\s+/g, ' ').trim();

        if (op === 'is null') return leftVal === null || leftVal === undefined;
        if (op === 'is not null') return leftVal !== null && leftVal !== undefined;
        if (op === 'is true') return leftVal === true;
        if (op === 'is false') return leftVal === false;

        // Handle "in (val, val, ...)" or "in [array]"
        if (op === 'in' || op === 'not in') {
          let list: any[] = [];
          const next = peek();
          if (next?.kind === 'lparen') {
            consume();
            while (peek() && peek()!.kind !== 'rparen') {
              const item = consume();
              if (item.kind === 'val') list.push(item.val);
              else if (item.kind === 'col') list.push(readColValue(ctx, item.col!));
            }
            if (peek()?.kind === 'rparen') consume();
          } else if (next?.kind === 'val') {
            const raw = consume().val;
            list = Array.isArray(raw) ? raw : [raw];
          }
          const matched = list.some((item) => valuesEqual(leftVal, item));
          return op === 'in' ? matched : !matched;
        }

        // Read RHS (col or val)
        const rhsTok = peek();
        let rightVal: any;
        if (rhsTok?.kind === 'col') {
          rightVal = readColValue(ctx, consume().col!);
        } else if (rhsTok?.kind === 'val') {
          rightVal = consume().val;
        } else if (rhsTok?.kind === 'text' && rhsTok.text === 'true') {
          consume();
          rightVal = true;
        } else if (rhsTok?.kind === 'text' && rhsTok.text === 'false') {
          consume();
          rightVal = false;
        } else if (rhsTok?.kind === 'text' && rhsTok.text === 'null') {
          consume();
          rightVal = null;
        }

        if (op === '=') return valuesEqual(leftVal, rightVal);
        if (op === '<>' || op === '!=') {
          if (leftVal === null || leftVal === undefined || rightVal === null || rightVal === undefined) {
            return false;
          }
          return !valuesEqual(leftVal, rightVal);
        }
        if (op === '>') {
          return leftVal != null && rightVal != null && normalizeComparable(leftVal) > normalizeComparable(rightVal);
        }
        if (op === '>=') {
          return leftVal != null && rightVal != null && normalizeComparable(leftVal) >= normalizeComparable(rightVal);
        }
        if (op === '<') {
          return leftVal != null && rightVal != null && normalizeComparable(leftVal) < normalizeComparable(rightVal);
        }
        if (op === '<=') {
          return leftVal != null && rightVal != null && normalizeComparable(leftVal) <= normalizeComparable(rightVal);
        }
        if (op === 'ilike') return likeMatch(leftVal, rightVal, true);
        if (op === 'not ilike') return !likeMatch(leftVal, rightVal, true);
        if (op === 'like') return likeMatch(leftVal, rightVal, false);
        if (op === 'not like') return !likeMatch(leftVal, rightVal, false);
      }

      return Boolean(leftVal);
    }

    // Consume unexpected token safely (e.g., "true" / "false" / "1 = 1")
    const raw = consume();
    if (raw.kind === 'text') {
      if (raw.text === 'true' || raw.text === '1=1') return true;
      if (raw.text === 'false' || raw.text === '1=0') return false;
    }
    return true;
  }

  return parseOr();
}

function applyDefaults(meta: TableMeta, input: Row, nextSerial: (tableName: string) => number): Row {
  const row: Row = {};
  for (const [prop, col] of Object.entries(meta.columnsByProp)) {
    const provided = input[prop];
    if (provided !== undefined) {
      row[prop] = provided instanceof Date ? new Date(provided.getTime()) : provided;
      continue;
    }

    if (col.columnType === 'PgSerial' || col.columnType === 'PgBigSerial53' || col.columnType === 'PgBigSerial64') {
      row[prop] = nextSerial(meta.name);
    } else if (col.defaultFn) {
      row[prop] = col.defaultFn();
    } else if (col.hasDefault) {
      if (col.columnType === 'PgUUID') {
        row[prop] = crypto.randomUUID();
      } else if (col.dataType === 'date' || col.columnType === 'PgTimestamp') {
        row[prop] = new Date();
      } else if (col.default !== undefined && !is(col.default, SQL)) {
        row[prop] = Array.isArray(col.default)
          ? [...col.default]
          : col.default && typeof col.default === 'object'
            ? { ...col.default }
            : col.default;
      } else if (is(col.default, SQL)) {
        const s = sqlToPlainString(col.default).trim().toLowerCase();
        if (s.includes('now')) row[prop] = new Date();
        else if (s.includes('gen_random_uuid')) row[prop] = crypto.randomUUID();
        else if (s === 'true') row[prop] = true;
        else if (s === 'false') row[prop] = false;
        else row[prop] = null;
      } else {
        row[prop] = null;
      }
    } else {
      row[prop] = null;
    }
  }
  return row;
}

function applySqlAssignment(meta: TableMeta, existing: Row, rawValue: any): any {
  if (!is(rawValue, SQL)) {
    return rawValue instanceof Date ? new Date(rawValue.getTime()) : rawValue;
  }

  const expr = sqlToPlainString(rawValue).trim();

  // GREATEST(0, col - N)
  const greatestSub = expr.match(/^GREATEST\(\s*([0-9.]+)\s*,\s*([a-zA-Z0-9_."]+)\s*-\s*([0-9.]+)\s*\)$/i);
  if (greatestSub) {
    const floor = Number(greatestSub[1]);
    const colName = greatestSub[2].replace(/"/g, '').split('.').pop()!;
    const prop = meta.propByDbName.get(colName) ?? colName;
    const delta = Number(greatestSub[3]);
    return Math.max(floor, Number(existing[prop] ?? 0) - delta);
  }

  // col + N or col - N
  const arith = expr.match(/^([a-zA-Z0-9_."]+)\s*([+-])\s*([0-9.]+)$/);
  if (arith) {
    const colName = arith[1].replace(/"/g, '').split('.').pop()!;
    const prop = meta.propByDbName.get(colName) ?? colName;
    const op = arith[2];
    const delta = Number(arith[3]);
    const current = Number(existing[prop] ?? 0);
    return op === '+' ? current + delta : current - delta;
  }

  if (expr.toLowerCase() === 'now()') return new Date();
  return existing;
}

function projectRow(shape: Record<string, any> | undefined, ctx: JoinedContext, primaryTable: string, joinedTables: string[]): any {
  if (!shape) {
    if (joinedTables.length === 0) {
      const r = ctx.get(primaryTable);
      return r ? cloneRow(r) : null;
    }
    const result: Record<string, any> = {};
    for (const tName of [primaryTable, ...joinedTables]) {
      const r = ctx.get(tName);
      result[tName] = r ? cloneRow(r) : null;
    }
    return result;
  }

  const out: Record<string, any> = {};
  for (const [alias, field] of Object.entries(shape)) {
    if (is(field, Table)) {
      const tName = getTableName(field as any);
      const r = ctx.get(tName);
      out[alias] = r ? cloneRow(r) : null;
    } else if (is(field, Column)) {
      const ref = getColumnRef(field);
      const v = readColValue(ctx, ref);
      out[alias] = v instanceof Date ? new Date(v.getTime()) : v === undefined ? null : v;
    } else if (is(field, SQL)) {
      out[alias] = null;
    } else {
      out[alias] = field;
    }
  }
  return out;
}

function isAggregateShape(shape: Record<string, any> | undefined): boolean {
  if (!shape) return false;
  return Object.values(shape).some((v) => {
    if (!is(v, SQL)) return false;
    const s = sqlToPlainString(v).toLowerCase();
    return /\b(count|sum|avg|min|max)\s*\(/.test(s);
  });
}

function evalAggregateRow(shape: Record<string, any>, contexts: JoinedContext[]): Row {
  const out: Row = {};
  for (const [alias, field] of Object.entries(shape)) {
    if (is(field, SQL)) {
      const s = sqlToPlainString(field).toLowerCase();
      if (s.includes('count(')) {
        out[alias] = contexts.length;
      } else if (s.includes('sum(') || s.includes('coalesce(sum(')) {
        const colMatch = s.match(/sum\((?:[a-zA-Z0-9_"]+\.)?"?([a-zA-Z0-9_]+)"?\)/);
        if (colMatch) {
          const dbCol = colMatch[1];
          let sum = 0;
          for (const ctx of contexts) {
            for (const row of ctx.values()) {
              if (!row) continue;
              const val = row[dbCol] ?? row[snakeToCamel(dbCol)];
              if (val !== undefined && val !== null) {
                sum += Number(val) || 0;
                break;
              }
            }
          }
          out[alias] = sum;
        } else {
          out[alias] = 0;
        }
      } else {
        out[alias] = 0;
      }
    } else if (is(field, Column)) {
      const ref = getColumnRef(field);
      out[alias] = contexts[0] ? readColValue(contexts[0], ref) ?? null : null;
    } else {
      out[alias] = null;
    }
  }
  return out;
}

function snakeToCamel(s: string): string {
  return s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function getOrderSpec(orderExpr: any): { col?: { tableName: string; prop: string; dbName: string }; desc: boolean } {
  if (is(orderExpr, Column)) {
    return { col: getColumnRef(orderExpr), desc: false };
  }
  if (is(orderExpr, SQL)) {
    const tokens = flattenSqlChunks(orderExpr);
    const colTok = tokens.find((t) => t.kind === 'col');
    const text = tokens
      .filter((t) => t.kind === 'text')
      .map((t) => t.text ?? '')
      .join(' ');
    return {
      col: colTok?.col,
      desc: /\bdesc\b/i.test(text),
    };
  }
  return { desc: false };
}

function createStoreInstance() {
  const tables: TableRowsMap = new Map();
  const serialCounters = new Map<string, number>();

  const getRows = (tableName: string): Row[] => {
    let rows = tables.get(tableName);
    if (!rows) {
      rows = [];
      tables.set(tableName, rows);
    }
    return rows;
  };

  const nextSerial = (tableName: string): number => {
    const rows = getRows(tableName);
    const maxExisting = rows.reduce((max, r) => (typeof r.id === 'number' && r.id > max ? r.id : max), 0);
    const next = Math.max(serialCounters.get(tableName) ?? 0, maxExisting) + 1;
    serialCounters.set(tableName, next);
    return next;
  };

  const findConflictIndex = (meta: TableMeta, candidate: Row, target?: any): number => {
    const rows = getRows(meta.name);
    let groups: string[][] = meta.uniqueGroups;
    if (target) {
      const targetCols = Array.isArray(target) ? target : [target];
      const props = targetCols
        .map((c: any) => (is(c, Column) ? getColumnRef(c).prop : typeof c === 'string' ? meta.propByDbName.get(c) ?? c : null))
        .filter(Boolean) as string[];
      if (props.length > 0) groups = [props];
    }

    if (groups.length === 0) return -1;

    return rows.findIndex((existing) =>
      groups.some((props) =>
        props.every((prop) => {
          const ev = existing[prop];
          const cv = candidate[prop];
          if (ev === null || ev === undefined || cv === null || cv === undefined) return false;
          return valuesEqual(ev, cv);
        }),
      ),
    );
  };

  const snapshot = () => {
    const tablesCopy: TableRowsMap = new Map();
    for (const [k, v] of tables.entries()) {
      tablesCopy.set(k, v.map(cloneRow));
    }
    const countersCopy = new Map(serialCounters);
    return { tablesCopy, countersCopy };
  };

  const restore = (snap: { tablesCopy: TableRowsMap; countersCopy: Map<string, number> }) => {
    tables.clear();
    for (const [k, v] of snap.tablesCopy.entries()) {
      tables.set(k, v);
    }
    serialCounters.clear();
    for (const [k, v] of snap.countersCopy.entries()) {
      serialCounters.set(k, v);
    }
  };

  const makeSelectBuilder = (shape?: Record<string, any>) => {
    let primaryMeta: TableMeta | null = null;
    const joins: Array<{ type: 'inner' | 'left'; meta: TableMeta; on: any }> = [];
    let whereExpr: any = null;
    let orderExprs: any[] = [];
    let limitVal: number | null = null;
    let offsetVal = 0;

    const execute = async (): Promise<any[]> => {
      if (!primaryMeta) return [];
      const baseRows = getRows(primaryMeta.name);
      let contexts: JoinedContext[] = baseRows.map((row) => {
        const ctx: JoinedContext = new Map();
        ctx.set(primaryMeta!.name, row);
        return ctx;
      });

      for (const join of joins) {
        const rightRows = getRows(join.meta.name);
        const nextContexts: JoinedContext[] = [];
        for (const ctx of contexts) {
          let matchedAny = false;
          for (const rightRow of rightRows) {
            const candidate: JoinedContext = new Map(ctx);
            candidate.set(join.meta.name, rightRow);
            if (evalCondition(join.on, candidate)) {
              matchedAny = true;
              nextContexts.push(candidate);
            }
          }
          if (!matchedAny && join.type === 'left') {
            const candidate: JoinedContext = new Map(ctx);
            candidate.set(join.meta.name, null);
            nextContexts.push(candidate);
          }
        }
        contexts = nextContexts;
      }

      if (whereExpr) {
        contexts = contexts.filter((ctx) => evalCondition(whereExpr, ctx));
      }

      if (isAggregateShape(shape)) {
        return [evalAggregateRow(shape!, contexts)];
      }

      if (orderExprs.length > 0) {
        const specs = orderExprs.map(getOrderSpec).filter((s) => s.col);
        contexts.sort((a, b) => {
          for (const spec of specs) {
            const av = readColValue(a, spec.col!);
            const bv = readColValue(b, spec.col!);
            if (av === bv) continue;
            if (av === null || av === undefined) return 1;
            if (bv === null || bv === undefined) return -1;
            const na = normalizeComparable(av);
            const nb = normalizeComparable(bv);
            let cmp = 0;
            if (typeof na === 'string' && typeof nb === 'string') {
              cmp = na.localeCompare(nb);
            } else {
              cmp = na < nb ? -1 : na > nb ? 1 : 0;
            }
            if (cmp !== 0) return spec.desc ? -cmp : cmp;
          }
          return 0;
        });
      }

      const start = Math.max(0, offsetVal || 0);
      const sliced = limitVal !== null ? contexts.slice(start, start + limitVal) : contexts.slice(start);
      const joinedNames = joins.map((j) => j.meta.name);
      return sliced.map((ctx) => projectRow(shape, ctx, primaryMeta!.name, joinedNames));
    };

    const builder: any = {
      from(table: any) {
        primaryMeta = getTableMeta(table);
        return builder;
      },
      innerJoin(table: any, on: any) {
        joins.push({ type: 'inner', meta: getTableMeta(table), on });
        return builder;
      },
      leftJoin(table: any, on: any) {
        joins.push({ type: 'left', meta: getTableMeta(table), on });
        return builder;
      },
      where(cond: any) {
        whereExpr = cond;
        return builder;
      },
      orderBy(...exprs: any[]) {
        orderExprs = exprs.flat();
        return builder;
      },
      groupBy(..._exprs: any[]) {
        return builder;
      },
      having(..._exprs: any[]) {
        return builder;
      },
      limit(n: number) {
        limitVal = n;
        return builder;
      },
      offset(n: number) {
        offsetVal = n;
        return builder;
      },
      then(onFulfilled: any, onRejected: any) {
        return execute().then(onFulfilled, onRejected);
      },
      catch(onRejected: any) {
        return execute().catch(onRejected);
      },
      finally(onFinally: any) {
        return execute().finally(onFinally);
      },
    };
    return builder;
  };

  const makeInsertBuilder = (table: any) => {
    const meta = getTableMeta(table);
    let pendingValues: Row[] = [];
    let conflictMode: 'none' | 'nothing' | 'update' = 'none';
    let conflictTarget: any = undefined;
    let conflictSet: Record<string, any> | undefined = undefined;
    let returningShape: Record<string, any> | undefined = undefined;
    let wantsReturning = false;

    const execute = async (): Promise<any[]> => {
      const rows = getRows(meta.name);
      const affected: Row[] = [];

      for (const rawInput of pendingValues) {
        const candidate = applyDefaults(meta, rawInput, nextSerial);
        const existingIdx = findConflictIndex(meta, candidate, conflictTarget);

        if (existingIdx !== -1) {
          if (conflictMode === 'nothing') {
            continue;
          }
          if (conflictMode === 'update' && conflictSet) {
            const targetRow = rows[existingIdx];
            for (const [prop, val] of Object.entries(conflictSet)) {
              if (val === undefined) continue;
              targetRow[prop] = applySqlAssignment(meta, targetRow, val);
            }
            affected.push(cloneRow(targetRow));
            continue;
          }
          throw new Error(`Duplicate key value violates unique constraint on table "${meta.name}"`);
        }

        rows.push(candidate);
        affected.push(cloneRow(candidate));
      }

      if (!wantsReturning) return affected;
      return affected.map((row) => {
        const ctx: JoinedContext = new Map([[meta.name, row]]);
        return projectRow(returningShape, ctx, meta.name, []);
      });
    };

    const builder: any = {
      values(input: Row | Row[]) {
        pendingValues = Array.isArray(input) ? input : [input];
        return builder;
      },
      onConflictDoNothing(opts?: { target?: any }) {
        conflictMode = 'nothing';
        conflictTarget = opts?.target;
        return builder;
      },
      onConflictDoUpdate(opts: { target?: any; set: Record<string, any> }) {
        conflictMode = 'update';
        conflictTarget = opts.target;
        conflictSet = opts.set;
        return builder;
      },
      returning(shape?: Record<string, any>) {
        wantsReturning = true;
        returningShape = shape;
        return builder;
      },
      then(onFulfilled: any, onRejected: any) {
        return execute().then(onFulfilled, onRejected);
      },
      catch(onRejected: any) {
        return execute().catch(onRejected);
      },
      finally(onFinally: any) {
        return execute().finally(onFinally);
      },
    };
    return builder;
  };

  const makeUpdateBuilder = (table: any) => {
    const meta = getTableMeta(table);
    let setValues: Record<string, any> = {};
    let whereExpr: any = null;
    let returningShape: Record<string, any> | undefined = undefined;
    let wantsReturning = false;

    const execute = async (): Promise<any[]> => {
      const rows = getRows(meta.name);
      const updated: Row[] = [];
      for (const row of rows) {
        const ctx: JoinedContext = new Map([[meta.name, row]]);
        if (whereExpr && !evalCondition(whereExpr, ctx)) continue;
        for (const [prop, val] of Object.entries(setValues)) {
          if (val === undefined) continue;
          row[prop] = applySqlAssignment(meta, row, val);
        }
        updated.push(cloneRow(row));
      }
      if (!wantsReturning) return updated;
      return updated.map((row) => {
        const ctx: JoinedContext = new Map([[meta.name, row]]);
        return projectRow(returningShape, ctx, meta.name, []);
      });
    };

    const builder: any = {
      set(vals: Record<string, any>) {
        setValues = vals;
        return builder;
      },
      where(cond: any) {
        whereExpr = cond;
        return builder;
      },
      returning(shape?: Record<string, any>) {
        wantsReturning = true;
        returningShape = shape;
        return builder;
      },
      then(onFulfilled: any, onRejected: any) {
        return execute().then(onFulfilled, onRejected);
      },
      catch(onRejected: any) {
        return execute().catch(onRejected);
      },
      finally(onFinally: any) {
        return execute().finally(onFinally);
      },
    };
    return builder;
  };

  const makeDeleteBuilder = (table: any) => {
    const meta = getTableMeta(table);
    let whereExpr: any = null;
    let returningShape: Record<string, any> | undefined = undefined;
    let wantsReturning = false;

    const execute = async (): Promise<any[]> => {
      const rows = getRows(meta.name);
      const kept: Row[] = [];
      const removed: Row[] = [];
      for (const row of rows) {
        const ctx: JoinedContext = new Map([[meta.name, row]]);
        if (!whereExpr || evalCondition(whereExpr, ctx)) {
          removed.push(cloneRow(row));
        } else {
          kept.push(row);
        }
      }
      tables.set(meta.name, kept);
      if (!wantsReturning) return removed;
      return removed.map((row) => {
        const ctx: JoinedContext = new Map([[meta.name, row]]);
        return projectRow(returningShape, ctx, meta.name, []);
      });
    };

    const builder: any = {
      where(cond: any) {
        whereExpr = cond;
        return builder;
      },
      returning(shape?: Record<string, any>) {
        wantsReturning = true;
        returningShape = shape;
        return builder;
      },
      then(onFulfilled: any, onRejected: any) {
        return execute().then(onFulfilled, onRejected);
      },
      catch(onRejected: any) {
        return execute().catch(onRejected);
      },
      finally(onFinally: any) {
        return execute().finally(onFinally);
      },
    };
    return builder;
  };

  const mockDb: any = {
    select: (shape?: Record<string, any>) => makeSelectBuilder(shape),
    selectDistinct: (shape?: Record<string, any>) => makeSelectBuilder(shape),
    insert: (table: any) => makeInsertBuilder(table),
    update: (table: any) => makeUpdateBuilder(table),
    delete: (table: any) => makeDeleteBuilder(table),
    execute: async () => ({ rows: [] }),
    transaction: async <T>(fn: (tx: any) => Promise<T>): Promise<T> => {
      const snap = snapshot();
      try {
        return await fn(mockDb);
      } catch (error) {
        restore(snap);
        throw error;
      }
    },
  };

  return mockDb;
}

export function createMockDb(): any {
  return createStoreInstance();
}
