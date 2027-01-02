import {
  createVerificationHtmlResponse,
  renderYandexVerificationHtml,
} from "@/lib/webmasterVerification";

export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  return createVerificationHtmlResponse(renderYandexVerificationHtml(), true);
}

export async function HEAD(): Promise<Response> {
  return createVerificationHtmlResponse(renderYandexVerificationHtml(), false);
}
