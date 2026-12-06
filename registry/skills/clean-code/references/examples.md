# Clean Code Examples (TypeScript)

## Guard clauses instead of nesting

Before:
```ts
function getDiscount(user: User | null, cart: Cart) {
  if (user) {
    if (user.isActive) {
      if (cart.items.length > 0) {
        return cart.total * 0.1;
      }
    }
  }
  return 0;
}
```

After:
```ts
function getDiscount(user: User | null, cart: Cart) {
  if (!user?.isActive) return 0;
  if (cart.items.length === 0) return 0;
  return cart.total * DISCOUNT_RATE;
}
```

## Flag parameter becomes two functions

Before: `renderButton(label, true)` where `true` means "danger style".
After: `renderButton(label)` and `renderDangerButton(label)`.

## Magic values

Before: `if (retries > 3) await sleep(86400000);`
After:
```ts
const MAX_RETRIES = 3;
const RETRY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
if (retries > MAX_RETRIES) await sleep(RETRY_COOLDOWN_MS);
```

## Swallowed error

Before:
```ts
try { await saveOrder(order); } catch (e) {}
```
After:
```ts
try {
  await saveOrder(order);
} catch (error) {
  throw new Error(`Failed to save order ${order.id}`, { cause: error });
}
```

## any becomes unknown

Before: `function parse(input: any) { return input.name.trim(); }`
After:
```ts
function parse(input: unknown): string {
  if (typeof input !== "object" || input === null || !("name" in input)) {
    throw new Error("Invalid input: missing name");
  }
  return String((input as { name: unknown }).name).trim();
}
```

## Premature abstraction

Before: a `BaseRepository<T>` with generic hooks, used by exactly one class.
After: one plain class. Extract only when a third real use shows what is truly shared.
