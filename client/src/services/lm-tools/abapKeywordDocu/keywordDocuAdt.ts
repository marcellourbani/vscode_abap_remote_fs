import { type ADTClient, type KeywordDocuRoute } from "abap-adt-api"

const routes = new WeakMap<ADTClient, Promise<KeywordDocuRoute | undefined>>()

export async function getKeywordDocuRoute(
  client: ADTClient
): Promise<KeywordDocuRoute | undefined> {
  const cached = routes.get(client)
  if (cached) return cached
  const route = client.resolveRoute()
  routes.set(client, route)
  void route.catch(() => routes.delete(client))
  return route
}
