import {
  createVerificationHtmlResponse,
  renderYandexVerificationHtml,
} from "../../../src/lib/webmasterVerification";

export const dynamic = "force-static";

export async function GET(): Promise<Response> {
  return createVerificationHtmlResponse(renderYandexVerificationHtml(), true);
}
