# Walk-in Clinic: server

DHIS2 metadata and demo data for the Walk-in Clinic app (`apps/walk-in`). A demonstration, not for production.

One tracker programme, **Clinic care**, at four clinics in Tessaly District. Its twelve repeatable stages are the
forms a visit is built from; a visit is every form filled for a person on one day at one clinic. Everything is declared
in `src/catalogue.ts`; `src/metadata/build.ts` compiles it into one `/api/metadata` payload.

## Run it

```sh
pnpm walk-in:reset 42   # wipe, start an empty DHIS2 2.42 on http://127.0.0.1:58095, import metadata, seed
pnpm walk-in:up 42      # start it again, keeping the database
pnpm walk-in:down       # stop it, keeping the database
pnpm dev:walk-in        # the app
```

Log in as `admin` / `district`. The metadata step gives admin capture, view and search access to the whole country;
programme, stages and Person are shared `rwrw----`, so any user with tracker authorities can use the app.

## Another server

```sh
WALK_IN_URL=https://play.example.org WALK_IN_USER=admin WALK_IN_PASSWORD=… pnpm --filter @dhis2-blocks/walk-in metadata
WALK_IN_URL=https://play.example.org WALK_IN_USER=admin WALK_IN_PASSWORD=… pnpm --filter @dhis2-blocks/walk-in seed
```

The seed refuses to run where people already exist. Dates count back from the day it runs, so some people are always
seen today and yesterday. `--seed <n>` picks another set of people.

## The story people, at Harrow Bridge Health Centre

| Person               | History                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| Teodric Halloran, 56 | Hypertension over eight visits: 172/104 down to 134/84, a second tablet, stopped smoking. Seen today. |
| Mireva Ashcombe, 4   | Malaria three times, anaemia, severe pneumonia referred to the district hospital. Seen yesterday.     |
| Esmira Kettering, 48 | Type 2 diabetes from diagnosis to control, penicillin allergy, a urine infection.                     |
| Jarek Dallow, 23     | Malaria, then a machete cut to the left palm: six sutures, out ten days later.                        |

Clinic numbers are reserved from the server in order of first visit; the seed prints each story person's number.
