export interface YandexVerificationConfig {
  readonly code: string;
  readonly filename: string;
}

export const YANDEX_VERIFICATION: YandexVerificationConfig = {
  code: "7b30c6223a2ff1e7",
  filename: "yandex_7b30c6223a2ff1e7.html",
};

export function renderYandexVerificationHtml(
  code: string = YANDEX_VERIFICATION.code,
): string {
  return [
    "<html>",
    "    <head>",
    '        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">',
    "    </head>",
    `    <body>Verification: ${code}</body>`,
    "</html>",
    "",
  ].join("\n");
}

export function createVerificationHtmlResponse(
  html: string,
  includeBody: boolean = true,
): Response {
  return new Response(includeBody ? html : null, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300",
    },
  });
}
