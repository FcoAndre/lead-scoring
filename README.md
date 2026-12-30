# FAS Marketing Hub

The form, the HubSpot form, the scored queue, the handoff desk, and the form builder for FAS Digital Marketing.

- `/form` saves a scored request to the queue.
- `/form2` is the first-contact form: the original scoring fields and optional marketing consent. Privacy is recorded when the request is sent, and the notice sits under the submit button. Country stays hidden as Israel, and HubSpot also receives the country code IL. Hidden fields keep the source page, language, policy version, and UTM values. The score is saved, and the HubSpot contact is created or updated.
- `/queue` lists saved leads from hot to cold.
- `/email` reads a brief or a scored lead, chooses the next action, shows the journey, and drafts the email. A person approves the draft. Nothing is sent.
- `/handoff` reviews HubSpot leads and scored requests. A proposal is prepared, a person approves it, then HubSpot lifecycle, lead status, and a note are written. SQL approvals also create a deal.
- `/sales` lists approved SQL handoffs with the brief and a 4-hour first-touch SLA.
- `/formbuilder` creates forms in three steps: details, fields, then publish. A published form keeps a public link at `/forms/[slug]`. Fields can map to HubSpot contact properties so a submission syncs to the CRM.
- `/login` is required for the hub. `/setup` creates the first admin. `/users` lets an admin create people and choose Queue, Email, Handoff, Sales, or Form builder.

Public pages stay open without a login: `/form`, `/form2`, `/forms/[slug]`, and `/privacy`.

## HubSpot on Form 2

Form 2 and the form builder read `HUBSPOT_ACCESS_TOKEN` on the server. Use a HubSpot service key with `crm.objects.contacts.read` and `crm.objects.contacts.write`. The form builder also needs permission to read contact properties so it can list the CRM fields. The handoff desk also needs `crm.objects.deals.read` and `crm.objects.deals.write` to create the sales deal. This HubSpot account requires `hs_legal_basis` before it will create a contact. Form 2 sets Legitimate interest - Lead when the person only asked for a reply, and Freely given consent from contact when they also accept marketing email. Mapped form-builder submissions still set Legitimate interest - Lead when the contact is new or the field is empty. The queue, the handoff desk, and the form builder use `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Portal login uses the same Supabase project. `SUPABASE_SERVICE_ROLE_KEY` is optional. With or without it, an admin can create a login that works immediately.

The handoff proposal uses written rules by default. If `HANDOFF_MODEL_API_KEY` or `OPENAI_API_KEY` is set, the desk asks a model for the same decision shape, then applies the SQL guardrails before a person can approve. The email desk uses the same keys. Without a key, it follows the written rules: hot leads get a reply, warm leads get nurture, cold leads get reactivation, and a thin brief gets questions first.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
