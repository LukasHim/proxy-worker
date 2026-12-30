# Proxy Worker

基于 Cloudflare Workers 的轻量级 HTTP 代理，支持重定向跟随、自定义请求头、CORS 响应头处理、Range 请求修复以及固定长度响应处理。

## 环境要求

- **Node.js** 20+（或任意 LTS 版本）
- **Yarn** 4.x（使用 Yarn Berry 管理依赖）
- **Wrangler** 4.x（Cloudflare Workers CLI）

## 安装

```bash
yarn install
```

## 开发

启动本地开发服务器（默认监听 `http://127.0.0.1:8787`）：

```bash
yarn dev      # 监听 0.0.0.0
yarn start    # 仅本地监听
```

## 构建与部署

```bash
yarn build    # 生成压缩后的产物到 ./dist
yarn deploy   # 部署到 Cloudflare Workers
```

## 测试

```bash
yarn test
```

## 部署

### Cloudflare Workers

```bash
yarn deploy
```

入口为 `src/index.ts`，由 `wrangler.jsonc` 配置。

### Vercel

项目同时提供 Vercel Functions 入口 `api/proxy.ts`，并通过 `vercel.json` 将所有路径重写到该函数，复用同一套核心逻辑 `src/app.ts`。

直接使用 Vercel CLI 或连接 Git 仓库部署即可：

```bash
vercel deploy
```

Vercel 默认使用 Node.js Runtime，无需额外配置。Cloudflare 专属的 `FixedLengthStream` 在 Vercel 中会自动回退为普通流式响应。

## 路由说明

请求路径相对于 Worker 域名，例如 `https://<worker>/<route>`。

### 直接代理

```
https://<worker>/https://example.com/path
```

以 `http://` 或 `https://` 开头的路径会直接转发到目标地址，默认不自动跟随上游重定向（`redirect: "manual"`）。

也兼容以下写法：

- 缺少斜杠：`https:/example.com` → `https://example.com`
- 省略协议：`example.com/path`（含 `localhost:8080/path` 等）→ `https://example.com/path`

无协议的目标地址默认按 `https` 处理，同样适用于 `redirect/`、`headers/` 及其组合路由中的目标地址。

### 重定向跟随

```
https://<worker>/redirect/https://example.com/path
```

转发请求并自动跟随上游重定向（`redirect: "follow"`）。

可与 `headers/` 组合使用：

```
https://<worker>/redirect/headers/<base64>/<目标地址>
```

先解析自定义请求头，再以 `redirect: "follow"` 转发请求。

### 自定义请求头

```
https://<worker>/headers/<base64>/<目标地址>
```

`<base64>` 为请求头的 Base64 编码内容（兼容标准 Base64 与 URL-safe Base64）。解码后的格式为每行一个请求头：

```
Header: Value
User-Agent: Mozilla/5.0
Referer: https://example.com/
```

规则：

- 以第一个 `:` 分隔 Header 名与值。
- Header 名与值都会去除首尾空格。
- 无法解析的行（缺少冒号、Header 名为空、Header 非法等）会被忽略，不会影响其他行。
- 自定义 Header 会在默认 Header 规则应用之后覆盖请求头，因此可以用于设置 `Referer`、`Cookie` 等默认被移除的 Header。
- 目标地址仅支持直接 URL，不支持其他路由前缀。

示例：

```bash
# 原始内容: Referer: https://example.com/
# Base64: UmVmZXJlcjogaHR0cHM6Ly9leGFtcGxlLmNvbS8=
https://<worker>/headers/UmVmZXJlcjogaHR0cHM6Ly9leGFtcGxlLmNvbS8=/https://example.com/file
```

### 预检与状态生成

- `OPTIONS` 请求返回 `204 No Content`，附带响应头规则。
- `/generate_204` 返回 `204 No Content`。
- `/generate_200`（以及该前缀开头的路径）返回 `200 OK`。

### 其他路径

未匹配上述路由的请求会转发到 `ASSET_URL` 配置的占位地址。

## 响应与请求处理

- 默认删除请求中的 `cookie`、`host`、`origin`、`referer`，并可通过 `x-cookie` 请求头恢复 `cookie`。
- 当客户端 `Accept-Encoding` 为 `identify` 时，请求上游时保持 `identify`。
- 默认删除响应的 `set-cookie`、`Content-Security-Policy`、`Content-Security-Policy-Report-Only`、`Clear-Site-Data`。
- 默认添加 CORS 响应头，允许跨域访问。
- 将相对 `Location` 重定向头改写为经由 Worker 代理的地址。
- 对于 `206 Partial Content` 响应，根据 `Content-Range` 修正 `Content-Length`。
- 对 `FIXED_LENGTH_RULES` 匹配的 URL，通过 `HEAD` + `Range: bytes=0-` 获取完整长度并使用 `FixedLengthStream` 输出。

## 项目结构

- `src/index.ts` – Cloudflare Workers 入口
- `src/app.ts` – 平台无关的路由分发与核心逻辑
- `api/proxy.ts` – Vercel Functions 入口
- `vercel.json` – Vercel 路由重写配置
- `src/config.ts` – 默认请求/响应头规则、固定长度规则与占位地址配置
- `src/handlers/proxy.ts` – 上游请求转发与下游响应构建
- `src/utils/headers.ts` – Header 规则应用工具
- `src/utils/match.ts` – 路径前缀匹配工具
- `test/` – 基于 `@cloudflare/vitest-plugin` 的 Workers 运行时测试
- `vitest.config.ts` – Vitest + Cloudflare Workers 测试配置
- `worker-configuration.d.ts` – 由 `yarn cf-typegen` 生成的 Worker 运行时与 `Env` 类型
- `wrangler.jsonc` – Cloudflare Worker 配置
