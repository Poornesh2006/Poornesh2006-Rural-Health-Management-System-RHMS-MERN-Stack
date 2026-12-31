/*
 * Loaded into the guide's private API (node --import). Writes one line per
 * answered request to .work/calls.jsonl, so the API chapter shows what the
 * running program really receives and returns.
 */
import http from "node:http";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FILE = fileURLToPath(new URL("../.work/calls.jsonl", import.meta.url));
const create = http.createServer;
http.createServer = (handler) =>
  create((request, response) => {
    const sent = [];
    const emit = request.emit;
    request.emit = function patched(event, chunk, ...rest) {
      if (event === "data" && Buffer.isBuffer(chunk)) sent.push(chunk);
      return emit.call(this, event, chunk, ...rest);
    };
    const { write, end } = response;
    const got = [];
    const keep = (chunk) => (typeof chunk === "string" || Buffer.isBuffer(chunk)) && got.push(Buffer.from(chunk));
    response.write = function patched(chunk, ...rest) {
      keep(chunk);
      return write.call(this, chunk, ...rest);
    };
    response.end = function patched(chunk, ...rest) {
      keep(chunk);
      try {
        const type = String(response.getHeader("content-type") || "");
        const json = /json/.test(type);
        const sentJson = /json/.test(String(request.headers["content-type"] || ""));
        if (request.route)
          appendFileSync(FILE, `${JSON.stringify({
            method: request.method,
            path: `${request.baseUrl}${request.route.path}`.replace(/^\/api\/v1/, "").replace(/(.)\/$/, "$1"),
            url: request.originalUrl.replace(/^\/api\/v1/, ""),
            role: request.user?.role || "",
            status: response.statusCode,
            type,
            size: Buffer.concat(got).length,
            body: sentJson ? Buffer.concat(sent).toString("utf8").slice(0, 6000) : sent.length ? "(file)" : "",
            answer: json ? Buffer.concat(got).toString("utf8").slice(0, 60000) : "",
          })}\n`);
      } catch {
        // Recording never stops the program.
      }
      return end.call(this, chunk, ...rest);
    };
    handler(request, response);
  });
