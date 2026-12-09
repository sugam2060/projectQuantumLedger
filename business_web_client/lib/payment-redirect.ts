import type { PaymentInitiation } from "@/types/shared/api";

/**
 * Sends the browser to the provider: a plain navigation for GET, an auto-submitted hidden form for POST.
 * The server action already checked that `url` is http(s) and `fields` are strings.
 */
export function redirectToProvider({ method, url, fields }: PaymentInitiation): void {
  if (method === "GET" || fields === null) {
    window.location.assign(url);
    return;
  }
  const form = document.createElement("form");
  form.method = "POST";
  form.action = url;
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}
