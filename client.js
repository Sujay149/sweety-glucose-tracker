export async function api(path, body, method = body ? "POST" : "GET") {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => {
    throw Error("Could not reach Sweety. Try again.");
  });
  if (res.status === 401 && path !== "login" && path !== "me")
    window.dispatchEvent(new Event("expired"));
  if (!res.ok) throw Error(data.error);
  return data;
}
export const format = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
