# Landlord silent, roof leaking

> A tenant reports a leak. The AI does everything it's allowed to, then a person has to decide. See it from both sides: the tenant's phone, then the property manager's screen.

A concept by Abdussalam Popoola for Aloft, styled after aloft.so. It is not an official Aloft product, and the Aloft name and logo belong to Aloft.

Scripted prototype. People, prices and messages are fictional, and nothing is really sent.

## Demo

`npm install`, then `npm run dev`. It works offline.

1. **Tomos reports a leak.** Press Send to move through his chat, then "See what the manager sees".
2. **Leah decides.** Click a reason to see its evidence in the record. Choose, check or edit the messages, then send.
3. **Tomos hears back.** "See what Tomos sees" shows the message she sent.
4. **Set the rule.** Back in the manager's view, change the hours or the cap and watch "On this job" update.

The strip at the bottom has the presenter controls:

These work in the manager's view:

- **Landlord approves** works at any point. Before sending, it changes the choices. After sending, it books the repair.
- **Roofer raises the price** works once the temporary cover is booked.
- **Restart** goes back to the beginning.

## What I learned

See [lessons.md](./lessons.md).
