import { createFoodDraftHandler } from '../_shared/food-draft-handler.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
}
Deno.serve(createFoodDraftHandler({ env: (key) => Deno.env.get(key) }))
