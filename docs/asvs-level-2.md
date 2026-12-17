# OWASP ASVS 5.0, Level 2: where Ops Brief stands

Every Level 1 and Level 2 requirement of the [OWASP Application Security Verification Standard 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0), with where the code meets it. Written by the project, not by an outside auditor.

| Status | Meaning |
| --- | --- |
| Met | The code or the build does it. Where it says so, a test checks it. |
| Partly | The app does its part; the rest is the host's. |
| Host | Up to whoever runs it. The [hardening checklist](../README.md#hardening-checklist) says what to set. |
| Not yet | Not built yet, and planned. |
| N/A | Doesn't apply, because Ops Brief has no such feature. |

**Totals:** Met 76, Partly 4, Host 10, Not yet 7, N/A 156 (of 253).

The two gaps that matter: there is no login yet (V6 to V8), so run it inside your network or behind single sign-on, and it writes no security logs yet (V16). Both are planned.

## V1 Encoding and Sanitization

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V1.1.1 | 2 | Input is decoded or unescaped into a canonical form only once, it is only decoded when encoded data in that form is expected, and that this … | Met | Input is parsed once: the settings file by the YAML parser then zod (src/config/load.ts), Jira JSON by JSON.parse then normalize (src/jira/normalize.ts). |
| V1.1.2 | 2 | The application performs output encoding and escaping either as a final step before being used by the interpreter for which it is intended … | Met | React escapes every value at render time; no raw HTML is written. |
| V1.2.1 | 1 | Output encoding for an HTTP response, HTML document, or XML document is relevant for the context required, such as encoding the relevant … | Met | React escapes text and attributes; no dangerouslySetInnerHTML anywhere. |
| V1.2.2 | 1 | When dynamically building URLs, untrusted data is encoded according to its context (e.g., URL encoding or base64url encoding for query or … | Met | Jira links are built as site + /browse/ + encodeURIComponent(key) (src/views/open-issues.ts); the site must be https:// (src/config/schema.ts). |
| V1.2.3 | 1 | Output encoding or escaping is used when dynamically building JavaScript content (including JSON), to avoid changing the message or … | Met | No JavaScript is built from data; the server sends React-rendered HTML only. |
| V1.2.4 | 1 | Data selection or database queries (e.g., SQL, HQL, NoSQL, Cypher) use parameterized queries, ORMs, entity frameworks, or are otherwise … | Met | No database. JQL is built only from the owner's settings file, never from visitors. |
| V1.2.5 | 1 | The application protects against OS command injection and that operating system calls use parameterized OS queries or use contextual … | N/A | Runs no OS commands. |
| V1.2.6 | 2 | The application protects against LDAP injection vulnerabilities, or that specific security controls to prevent LDAP injection have been … | N/A | No LDAP. |
| V1.2.7 | 2 | The application is protected against XPath injection attacks by using query parameterization or precompiled queries. | N/A | No XPath. |
| V1.2.8 | 2 | LaTeX processors are configured securely (such as not using the "--shell-escape" flag) and an allowlist of commands is used to prevent … | N/A | No LaTeX. |
| V1.2.9 | 2 | The application escapes special characters in regular expressions (typically using a backslash) to prevent them from being misinterpreted … | Met | No regular expressions are built from input. |
| V1.3.1 | 1 | All untrusted HTML input from WYSIWYG editors or similar is sanitized using a well-known and secure HTML sanitization library or framework … | N/A | No rich-text input. |
| V1.3.2 | 1 | The application avoids the use of eval() or other dynamic code execution features such as Spring Expression Language (SpEL). Where there is … | Met | No eval or dynamic code; the CSP has no unsafe-eval in production (src/security/csp.ts). |
| V1.3.3 | 2 | Data being passed to a potentially dangerous context is sanitized beforehand to enforce safety measures, such as only allowing characters … | Met | Visitor input is one optional team name in the address, matched against the known team list (src/views/team-filter.ts). |
| V1.3.4 | 2 | User-supplied Scalable Vector Graphics (SVG) scriptable content is validated or sanitized to contain only tags and attributes (such as draw … | N/A | No user-supplied SVG; the bars are SVG built by the app. |
| V1.3.5 | 2 | The application sanitizes or disables user-supplied scriptable or expression template language content, such as Markdown, CSS or XSL … | Met | Jira descriptions, comments and Markdown are never fetched or rendered (src/jira/fields.ts). |
| V1.3.6 | 2 | The application protects against Server-side Request Forgery (SSRF) attacks, by validating untrusted data against an allowlist of … | Met | Outbound calls go only to the configured Jira site, only under /rest/api/3/, with no '..' and redirects refused (src/jira/http.ts). |
| V1.3.7 | 2 | The application protects against template injection attacks by not allowing templates to be built based on untrusted input. Where there is … | Met | No templates are built from input; React components only. |
| V1.3.8 | 2 | The application appropriately sanitizes untrusted input before use in Java Naming and Directory Interface (JNDI) queries and that JNDI is … | N/A | No JNDI. |
| V1.3.9 | 2 | The application sanitizes content before it is sent to memcache to prevent injection attacks. | N/A | No memcache. |
| V1.3.10 | 2 | Format strings which might resolve in an unexpected or malicious way when used are sanitized before being processed. | Met | No format strings are built from input. |
| V1.3.11 | 2 | The application sanitizes user input before passing to mail systems to protect against SMTP or IMAP injection. | N/A | Sends no mail. |
| V1.4.1 | 2 | The application uses memory-safe string, safer memory copy and pointer arithmetic to detect or prevent stack, buffer, or heap overflows. | N/A | Memory-safe runtime (Node.js). |
| V1.4.2 | 2 | Sign, range, and input validation techniques are used to prevent integer overflows. | N/A | Memory-safe runtime; counts are small integers. |
| V1.4.3 | 2 | Dynamically allocated memory and resources are released, and that references or pointers to freed memory are removed or set to null to … | N/A | Garbage-collected runtime. |
| V1.5.1 | 1 | The application configures XML parsers to use a restrictive configuration and that unsafe features such as resolving external entities are … | N/A | No XML. |
| V1.5.2 | 2 | Deserialization of untrusted data enforces safe input handling, such as using an allowlist of object types or restricting client-defined … | Met | Only JSON and YAML data are parsed, then checked against fixed shapes; no object deserialization. |

## V2 Validation and Business Logic

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V2.1.1 | 1 | The application's documentation defines input validation rules for how to check the validity of data items against an expected structure. … | Met | The settings file's shape and every rule is documented (docs/settings.md, src/config/schema.ts). |
| V2.1.2 | 2 | The application's documentation defines how to validate the logical and contextual consistency of combined data items, such as checking … | Met | Combined checks are documented, e.g. sprint dates must cover each sprint label (docs/setup-check.md). |
| V2.1.3 | 2 | Expectations for business logic limits and validations are documented, including both per-user and globally across the application. | Met | Refresh limits are documented: 3 per visitor and 10 overall a minute, Jira at most every 30 seconds (docs/ci-and-security.md). |
| V2.2.1 | 1 | Input is validated to enforce business or functional expectations for that input. This should either use positive validation against an … | Met | Settings are checked against a strict schema with allowed values and ranges; unknown keys are errors (src/config/schema.ts). |
| V2.2.2 | 1 | The application is designed to enforce input validation at a trusted service layer. While client-side validation improves usability and … | Met | All checks run on the server; the browser holds no logic that guards anything. |
| V2.2.3 | 2 | The application ensures that combinations of related data items are reasonable according to the pre-defined rules. | Met | The setup check flags settings that don't fit together (src/setup/check.ts). |
| V2.3.1 | 1 | The application will only process business logic flows for the same user in the expected sequential step order and without skipping steps. | N/A | No multi-step flows. |
| V2.3.2 | 2 | Business logic limits are implemented per the application's documentation to avoid business logic flaws being exploited. | Met | The documented Refresh limits are enforced (src/security/rate-limit.ts, src/jira/sync.ts). |
| V2.3.3 | 2 | Transactions are being used at the business logic level such that either a business logic operation succeeds in its entirety or it is … | N/A | No transactions; read-only. |
| V2.3.4 | 2 | Business logic level locking mechanisms are used to ensure that limited quantity resources (such as theater seats or delivery slots) cannot … | N/A | No limited resources to book. |
| V2.4.1 | 2 | Anti-automation controls are in place to protect against excessive calls to application functions that could lead to data exfiltration, … | Met | Refresh is rate-limited per visitor and overall, and Jira reads are cached for 5 minutes. |

## V3 Web Frontend Security

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V3.2.1 | 1 | Security controls are in place to prevent browsers from rendering content or functionality in HTTP responses in an incorrect context (e.g., … | Met | API routes send their own strict CSP (default-src 'none') and nosniff; every response has a Content-Type (next.config.ts). |
| V3.2.2 | 1 | Content intended to be displayed as text, rather than rendered as HTML, is handled using safe rendering functions (such as createTextNode … | Met | All text is rendered by React as text. |
| V3.3.1 | 1 | Cookies have the 'Secure' attribute set, and if the '\__Host-' prefix is not used for the cookie name, the '__Secure-' prefix must be used … | N/A | Sets no cookies. |
| V3.3.2 | 2 | Each cookie's 'SameSite' attribute value is set according to the purpose of the cookie, to limit exposure to user interface redress attacks … | N/A | Sets no cookies. |
| V3.3.3 | 2 | Cookies have the '__Host-' prefix for the cookie name unless they are explicitly designed to be shared with other hosts. | N/A | Sets no cookies. |
| V3.3.4 | 2 | If the value of a cookie is not meant to be accessible to client-side scripts (such as a session token), the cookie must have the … | N/A | Sets no cookies. |
| V3.4.1 | 1 | A Strict-Transport-Security header field is included on all responses to enforce an HTTP Strict Transport Security (HSTS) policy. A maximum … | Partly | Strict-Transport-Security with max-age 2 years and includeSubDomains on every response (next.config.ts). HTTPS itself comes from the host. |
| V3.4.2 | 1 | The Cross-Origin Resource Sharing (CORS) Access-Control-Allow-Origin header field is a fixed value by the application, or if the Origin … | Met | No CORS headers are sent, so other sites can't read responses. |
| V3.4.3 | 2 | HTTP responses include a Content-Security-Policy response header field which defines directives to ensure the browser only loads and … | Met | A fresh nonce-based CSP on every page, no unsafe-inline or unsafe-eval (src/proxy.ts, src/security/csp.ts). |
| V3.4.4 | 2 | All HTTP responses contain an 'X-Content-Type-Options: nosniff' header field. This instructs browsers not to use content sniffing and MIME … | Met | X-Content-Type-Options: nosniff on every response (next.config.ts). |
| V3.4.5 | 2 | The application sets a referrer policy to prevent leakage of technically sensitive data to third-party services via the 'Referer' HTTP … | Met | Referrer-Policy: no-referrer (next.config.ts). |
| V3.4.6 | 2 | The web application uses the frame-ancestors directive of the Content-Security-Policy header field for every HTTP response to ensure that … | Met | frame-ancestors 'none' in every CSP, plus X-Frame-Options: DENY. |
| V3.5.1 | 1 | Verify that, if the application does not rely on the CORS preflight mechanism to prevent disallowed cross-origin requests to use sensitive … | Met | The one state-changing call, POST /api/refresh, refuses cross-site requests via Sec-Fetch-Site (src/app/api/refresh/route.ts). |
| V3.5.2 | 1 | Verify that, if the application relies on the CORS preflight mechanism to prevent disallowed cross-origin use of sensitive functionality, … | N/A | Doesn't rely on CORS preflight. |
| V3.5.3 | 1 | HTTP requests to sensitive functionality use appropriate HTTP methods such as POST, PUT, PATCH, or DELETE, and not methods defined by the … | Met | Refresh only answers POST; pages answer only GET and HEAD, anything else gets 405 (src/proxy.ts). |
| V3.5.4 | 2 | Separate applications are hosted on different hostnames to leverage the restrictions provided by same-origin policy, including how … | Host | Run Ops Brief on its own hostname, as the hardening checklist says. |
| V3.5.5 | 2 | Messages received by the postMessage interface are discarded if the origin of the message is not trusted, or if the syntax of the message … | N/A | No postMessage. |
| V3.7.1 | 2 | The application only uses client-side technologies which are still supported and considered secure. Examples of technologies which do not … | Met | Only current web standards; no plugins. |
| V3.7.2 | 2 | The application will only automatically redirect the user to a different hostname or domain (which is not controlled by the application) … | Met | Only redirect is Refresh back to the same site's page. |

## V4 API and Web Service

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V4.1.1 | 1 | Every HTTP response with a message body contains a Content-Type header field that matches the actual content of the response, including the … | Met | Every response has a Content-Type with charset (checked in the Docker test run). |
| V4.1.2 | 2 | Only user-facing endpoints (intended for manual web-browser access) automatically redirect from HTTP to HTTPS, while other services or … | Host | HTTP to HTTPS redirects are the host's job (Vercel does it; behind your own proxy, set it there). |
| V4.1.3 | 2 | Any HTTP header field used by the application and set by an intermediary layer, such as a load balancer, a web proxy, or a … | Met | The app trusts no forwarded headers for security decisions; the rate limit's visitor key is documented as best-effort. |
| V4.2.1 | 2 | All application components (including load balancers, firewalls, and application servers) determine boundaries of incoming HTTP messages … | Host | Message framing is handled by Node.js and the host's proxy. |
| V4.3.1 | 2 | A query allowlist, depth limiting, amount limiting, or query cost analysis is used to prevent GraphQL or data layer expression Denial of … | N/A | No GraphQL. |
| V4.3.2 | 2 | GraphQL introspection queries are disabled in the production environment unless the GraphQL API is meant to be used by other parties. | N/A | No GraphQL. |
| V4.4.1 | 1 | WebSocket over TLS (WSS) is used for all WebSocket connections. | N/A | No WebSockets. |
| V4.4.2 | 2 | Verify that, during the initial HTTP WebSocket handshake, the Origin header field is checked against a list of origins allowed for the … | N/A | No WebSockets. |
| V4.4.3 | 2 | Verify that, if the application's standard session management cannot be used, dedicated tokens are being used for this, which comply with … | N/A | No WebSockets. |
| V4.4.4 | 2 | Dedicated WebSocket session management tokens are initially obtained or validated through the previously authenticated HTTPS session when … | N/A | No WebSockets. |

## V5 File Handling

All 9 requirements: **N/A**. Ops Brief takes no file uploads and serves no user files.

## V6 Authentication

All 35 requirements: **N/A**. No login yet. Not yet for a deployment that needs one: put it behind single sign-on (see the hardening checklist).

## V7 Session Management

All 18 requirements: **N/A**. No sessions or cookies yet; comes with the planned login.

## V8 Authorization

All 7 requirements: **N/A**. Everyone who can reach it sees the same read-only brief. Access is controlled by where you run it (see the hardening checklist).

## V9 Self-contained Tokens

All 7 requirements: **N/A**. No self-contained tokens (JWT) are issued or accepted.

## V10 OAuth and OIDC

All 29 requirements: **N/A**. No OAuth or OpenID Connect yet. The Jira login is a server-side API token.

## V11 Cryptography

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V11.1.1 | 2 | There is a documented policy for management of cryptographic keys and a cryptographic key lifecycle that follows a key management standard … | N/A | Holds no keys of its own. The Jira token's lifecycle is in the hardening checklist (rotate it, view-only user). |
| V11.1.2 | 2 | A cryptographic inventory is performed, maintained, regularly updated, and includes all cryptographic keys, algorithms, and certificates … | Met | Crypto in use: TLS to Jira (Node.js), the random CSP nonce, and Sigstore signing of release images. Listed in docs/security-overview.md. |
| V11.2.1 | 2 | Industry-validated implementations (including libraries and hardware-accelerated implementations) are used for cryptographic operations. | Met | Node.js crypto and Sigstore cosign; nothing home-made. |
| V11.2.2 | 2 | The application is designed with crypto agility such that random number, authenticated encryption, MAC, or hashing algorithms, key lengths, … | N/A | No application-level encryption. |
| V11.2.3 | 2 | All cryptographic primitives utilize a minimum of 128-bits of security based on the algorithm, key size, and configuration. For example, a … | Met | The nonce is 128 bits; TLS is Node's default. |
| V11.3.1 | 1 | Insecure block modes (e.g., ECB) and weak padding schemes (e.g., PKCS#1 v1.5) are not used. | N/A | No application-level encryption. |
| V11.3.2 | 1 | Only approved ciphers and modes such as AES with GCM are used. | N/A | No application-level encryption. |
| V11.3.3 | 2 | Encrypted data is protected against unauthorized modification preferably by using an approved authenticated encryption method or by … | N/A | No application-level encryption. |
| V11.4.1 | 1 | Only approved hash functions are used for general cryptographic use cases, including digital signatures, HMAC, KDF, and random bit … | N/A | Stores no passwords and derives no keys. |
| V11.4.2 | 2 | Passwords are stored using an approved, computationally intensive, key derivation function (also known as a "password hashing function"), … | N/A | Stores no passwords and derives no keys. |
| V11.4.3 | 2 | Hash functions used in digital signatures, as part of data authentication or data integrity are collision resistant and have appropriate … | N/A | Stores no passwords and derives no keys. |
| V11.4.4 | 2 | The application uses approved key derivation functions with key stretching parameters when deriving secret keys from passwords. The … | N/A | Stores no passwords and derives no keys. |
| V11.5.1 | 2 | All random numbers and strings which are intended to be non-guessable must be generated using a cryptographically secure pseudo-random … | Met | The CSP nonce is 16 bytes from crypto.getRandomValues (src/security/csp.ts). |
| V11.6.1 | 2 | Only approved cryptographic algorithms and modes of operation are used for key generation and seeding, and digital signature generation and … | Met | Release signatures use Sigstore keyless signing with GitHub's OIDC identity (.github/workflows/release.yml). |

## V12 Secure Communication

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V12.1.1 | 1 | Only the latest recommended versions of the TLS protocol are enabled, such as TLS 1.2 and TLS 1.3. The latest version of the TLS protocol … | Host | Inbound TLS versions are set by the host. Outbound to Jira uses Node's defaults (TLS 1.2 and 1.3). |
| V12.1.2 | 2 | Only recommended cipher suites are enabled, with the strongest cipher suites set as preferred. L3 applications must only support cipher … | Host | Inbound cipher suites are set by the host. |
| V12.1.3 | 2 | The application validates that mTLS client certificates are trusted before using the certificate identity for authentication or … | N/A | No mTLS. |
| V12.2.1 | 1 | TLS is used for all connectivity between a client and external facing, HTTP-based services, and does not fall back to insecure or … | Partly | Jira is only reached over https (enforced in src/config/schema.ts). Serving the app over HTTPS is the host's job; HSTS is sent. |
| V12.2.2 | 1 | External facing services use publicly trusted TLS certificates. | Host | Use a publicly trusted certificate on the host. |
| V12.3.1 | 2 | An encrypted protocol such as TLS is used for all inbound and outbound connections to and from the application, including monitoring … | Met | The only outbound connection is HTTPS to Jira. |
| V12.3.2 | 2 | TLS clients validate certificates received before communicating with a TLS server. | Met | Node validates Jira's certificate; certificate checks are never turned off. |
| V12.3.3 | 2 | TLS or another appropriate transport encryption mechanism used for all connectivity between internal, HTTP-based services within the … | N/A | No internal services. |
| V12.3.4 | 2 | TLS connections between internal services use trusted certificates. Where internally generated or self-signed certificates are used, the … | N/A | No internal services. |

## V13 Configuration

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V13.1.1 | 2 | All communication needs for the application are documented. This must include external services which the application relies upon and cases … | Met | The only outside service is Jira Cloud's REST API; listed with every endpoint in docs/security-overview.md and docs/jira-reader.md. |
| V13.2.1 | 2 | Communications between backend application components that don't support the application's standard user session mechanism, including APIs, … | Met | Jira calls are authenticated with the view-only user's API token. |
| V13.2.2 | 2 | Communications between backend application components, including local or operating system services, APIs, middleware, and data layers, are … | Met | Docs require a view-only Jira user, and the setup check warns if the user can change anything (src/setup/check.ts). The Docker image runs as a non-root user with a read-only file system. |
| V13.2.3 | 2 | If a credential has to be used for service authentication, the credential being used by the consumer is not a default credential (e.g., … | Met | There is no default credential; demo mode uses no login at all. |
| V13.2.4 | 2 | An allowlist is used to define the external resources or systems with which the application is permitted to communicate (e.g., for outbound … | Met | Allowlist in code: only the configured Jira site, only /rest/api/3/, only GET plus one read-only POST (src/jira/http.ts). |
| V13.2.5 | 2 | The web or application server is configured with an allowlist of resources or systems to which the server can send requests or load data or … | Partly | Enforced in the app's code (above). An egress allowlist on the server is in the hardening checklist. |
| V13.3.1 | 2 | A secrets management solution, such as a key vault, is used to securely create, store, control access to, and destroy backend secrets. … | Host | The token lives only in environment variables; use your host's secret store (Vercel environment variables, Docker or Kubernetes secrets). |
| V13.3.2 | 2 | Access to secret assets adheres to the principle of least privilege. | Met | Only the server reads the token; it never reaches the browser, logs or error messages. |
| V13.4.1 | 1 | The application is deployed either without any source control metadata, including the .git or .svn folders, or in a way that these folders … | Met | The Docker image has no .git or source tree (.dockerignore, Dockerfile); .git returns 404. |
| V13.4.2 | 2 | Debug modes are disabled for all components in production environments to prevent exposure of debugging features and information leakage. | Met | Production builds only; the dev CSP relaxations apply only in development (src/security/csp.ts). |
| V13.4.3 | 2 | Web servers do not expose directory listings to clients unless explicitly intended. | Met | No directory listings. |
| V13.4.4 | 2 | Using the HTTP TRACE method is not supported in production environments, to avoid potential information leakage. | Met | TRACE is refused by Node.js without echoing the request; pages answer 405 to other methods (src/proxy.ts). |
| V13.4.5 | 2 | Documentation (such as for internal APIs) and monitoring endpoints are not exposed unless explicitly intended. | Met | No API docs or monitoring endpoints, apart from /api/health, which only says ok. |

## V14 Data Protection

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V14.1.1 | 2 | All sensitive data created and processed by the application has been identified and classified into protection levels. This includes data … | Met | Data is classified in docs/security-overview.md: the Jira token (secret), Jira item data (company-internal), settings (not secret). |
| V14.1.2 | 2 | All sensitive data protection levels have a documented set of protection requirements. This must include (but not be limited to) … | Met | Each class's protection is listed in docs/security-overview.md. |
| V14.2.1 | 1 | Sensitive data is only sent to the server in the HTTP message body or header fields, and that the URL and query string do not contain … | Met | No sensitive data goes in addresses; the only query value is a team name. |
| V14.2.2 | 2 | The application prevents sensitive data from being cached in server components, such as load balancers and application caches, or ensures … | Met | The brief is kept only in the server's memory for 5 minutes; responses are no-store. |
| V14.2.3 | 2 | Defined sensitive data is not sent to untrusted parties (e.g., user trackers) to prevent unwanted collection of data outside of the … | Met | No analytics, trackers or outside scripts; the CSP blocks them. |
| V14.2.4 | 2 | Controls around sensitive data related to encryption, integrity verification, retention, how the data is to be logged, access controls … | Met | Only the fields the rules use are fetched; no descriptions, comments, attachments or assignees (src/jira/fields.ts). |
| V14.3.1 | 1 | Authenticated data is cleared from client storage, such as the browser DOM, after the client or session is terminated. The … | N/A | Nothing is stored in the browser and there are no sessions. |
| V14.3.2 | 2 | The application sets sufficient anti-caching HTTP response header fields (i.e., Cache-Control: no-store) so that sensitive data is not … | Met | Pages send Cache-Control: private, no-cache, no-store; the API sends no-store. |
| V14.3.3 | 2 | Data stored in browser storage (such as localStorage, sessionStorage, IndexedDB, or cookies) does not contain sensitive data, with the … | Met | Nothing is stored in browser storage. |

## V15 Secure Coding and Architecture

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V15.1.1 | 1 | Application documentation defines risk based remediation time frames for 3rd party component versions with vulnerabilities and for updating … | Met | SECURITY.md sets fix times: critical and high within 7 days, others in the weekly Dependabot round. |
| V15.1.2 | 2 | An inventory catalog, such as software bill of materials (SBOM), is maintained of all third-party libraries in use, including verifying … | Met | Each release publishes an SBOM with the Docker image (.github/workflows/release.yml); npm installs only from package-lock.json. |
| V15.1.3 | 2 | The application documentation identifies functionality which is time-consuming or resource-demanding. This must include how to prevent a … | Met | Reading Jira is the heavy part; documented with its guards in docs/ci-and-security.md. |
| V15.2.1 | 1 | The application only contains components which have not breached the documented update and remediation time frames. | Met | npm audit fails CI on high or critical; Dependabot runs weekly for npm, Actions and Docker. |
| V15.2.2 | 2 | The application has implemented defenses against loss of availability due to functionality which is time-consuming or resource-demanding, … | Met | 5-minute cache, one Jira read every 30 seconds at most, a minute's back-off after a failure, a 20-second timeout per call. |
| V15.2.3 | 2 | The production environment only includes functionality that is required for the application to function, and does not expose extraneous … | Met | The image holds only the built app, its settings example and the Keel demo data; no tests, npm or dev tools. |
| V15.3.1 | 1 | The application only returns the required subset of fields from a data object. For example, it should not return an entire data object, as … | Met | The server sends only what each screen shows; no API returns raw Jira data. |
| V15.3.2 | 2 | Where the application backend makes calls to external URLs, it is configured to not follow redirects unless it is intended functionality. | Met | Jira calls refuse redirects (redirect: "error" in src/jira/http.ts). |
| V15.3.3 | 2 | The application has countermeasures to protect against mass assignment attacks by limiting allowed fields per controller and action, e.g., … | N/A | Nothing is written. |
| V15.3.4 | 2 | All proxying and middleware components transfer the user's original IP address correctly using trusted data fields that cannot be … | Host | Visitor IPs are used only for the best-effort rate limit; set your proxy to pass them correctly. |
| V15.3.5 | 2 | The application explicitly ensures that variables are of the correct type and performs strict equality and comparator operations. This is … | Met | TypeScript strict mode and zod checks on every outside value. |
| V15.3.6 | 2 | JavaScript code is written in a way that prevents prototype pollution, for example, by using Set() or Map() instead of object literals. | Met | Data from Jira is copied field by field into new objects; no merging of outside objects. |
| V15.3.7 | 2 | The application has defenses against HTTP parameter pollution attacks, particularly if the application framework makes no distinction about … | Met | Each value is read from one named place; the team filter reads only ?team=. |

## V16 Security Logging and Error Handling

| ID | L | Requirement (shortened) | Status | Where, or why |
| --- | --- | --- | --- | --- |
| V16.1.1 | 2 | An inventory exists documenting the logging performed at each layer of the application's technology stack, what events are being logged, … | Not yet | Ops Brief writes no logs of its own yet. Planned with the login. |
| V16.2.1 | 2 | Each log entry includes necessary metadata (such as when, where, who, what) that would allow for a detailed investigation of the timeline … | Not yet | No logs yet. |
| V16.2.2 | 2 | Time sources for all logging components are synchronized, and that timestamps in security event metadata use UTC or include an explicit … | Not yet | No logs yet. |
| V16.2.3 | 2 | The application only stores or broadcasts logs to the files and services that are documented in the log inventory. | Not yet | No logs yet. |
| V16.2.4 | 2 | Logs can be read and correlated by the log processor that is in use, preferably by using a common logging format. | Not yet | No logs yet. |
| V16.2.5 | 2 | When logging sensitive data, the application enforces logging based on the data's protection level. For example, it may not be allowed to … | Met | Nothing sensitive is ever logged: the token never appears in errors (tests/jira-http.test.ts). |
| V16.3.1 | 2 | All authentication operations are logged, including successful and unsuccessful attempts. Additional metadata, such as the type of … | N/A | No login yet. |
| V16.3.2 | 2 | Failed authorization attempts are logged. For L3, this must include logging all authorization decisions, including logging when sensitive … | N/A | No authorization yet. |
| V16.3.3 | 2 | The application logs the security events that are defined in the documentation and also logs attempts to bypass the security controls, such … | Not yet | Refused Refresh presses aren't logged yet. |
| V16.3.4 | 2 | The application logs unexpected errors and security control failures such as backend TLS failures. | Partly | Jira failures show as a plain message on the page and the setup check; not written to a log yet. |
| V16.4.1 | 2 | All logging components appropriately encode data to prevent log injection. | Not yet | No logs yet. |
| V16.4.2 | 2 | Logs are protected from unauthorized access and cannot be modified. | Host | Logs from the host (Vercel, Docker) are protected by the host. |
| V16.4.3 | 2 | Logs are securely transmitted to a logically separate system for analysis, detection, alerting, and escalation. The aim is to ensure that … | Host | Forward the host's logs to your own system. |
| V16.5.1 | 2 | A generic message is returned to the consumer when an unexpected or security-sensitive error occurs, ensuring no exposure of sensitive … | Met | Visitors see a plain sentence, never a stack trace or Jira's own answer (src/jira/http.ts, src/data/source.ts). |
| V16.5.2 | 2 | The application continues to operate securely when external resource access fails, for example, by using patterns such as circuit breakers … | Met | If Jira fails, the last good brief stays up with a note saying how old it is. |
| V16.5.3 | 2 | The application fails gracefully and securely, including when an exception occurs, preventing fail-open conditions such as processing a … | Met | A bad settings file stops the app with a list of problems; nothing runs on half-checked settings. |

## V17 WebRTC

All 7 requirements: **N/A**. No WebRTC.

Source: the requirement list in OWASP's ASVS 5.0.0 CSV, Level 1 and 2 only. Requirement text is shortened; read the full wording in the standard (CC BY-SA 4.0).
