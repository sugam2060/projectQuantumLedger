# API Endpoint Details

The backend adds `/api/v1` as a global prefix. The endpoint paths below include
that prefix. UUIDs in examples are illustrative; credentials and tokens are
redacted. This document describes the HTTP routes currently declared by the
controllers.

## Application

### `GET /api/v1/`

**Description:** Health-independent greeting endpoint used to confirm that the
API process is responding. **Auth:** public. **Rate limit:** none. **Errors:**
none specific to the handler. **Idempotency:** read-only.

```json
{
  "phase": 1,
  "endpoint": "GET /api/v1/",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {},
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": "Hello World!"
  }
}
```

### `POST /api/v1/onboarding`

**Description:** Accepts an onboarding event payload, acknowledges it, and logs
the received object. The current handler does not persist the payload.
**Auth:** signed-in user (JWT). **Rate limit:** none. **Errors:** 400 for a
missing, non-object, or array body; 401 if authentication fails.
**Idempotency:** no idempotency key is supported; the handler only acknowledges
and logs each request.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/onboarding",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <access-token>",
      "Content-Type": "application/json"
    },
    "body": {
      "event": "business.created",
      "businessName": "Example Store"
    }
  },
  "responseData": {
    "httpStatus": 202,
    "body": {
      "acknowledged": true,
      "message": "Onboarding data received."
    }
  }
}
```

## User authentication

### `POST /api/v1/authentication/logout`

**Description:** Ends the authenticated session by deleting its refresh token
from Redis when a refresh token is supplied and belongs to the authenticated
user. Web clients may use the `refresh_token` cookie; desktop and mobile
clients may send `refreshToken` in the JSON body and clear their locally stored
tokens themselves. Web logout clears the `access_token` and `refresh_token`
cookies. **Auth:** signed-in user or platform user (JWT). **Errors:** 400 for
an invalid `x-client-type`; 401 for a missing or invalid access token.
**Idempotency:** safe to repeat; a missing or already revoked refresh token
does not prevent a successful response.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/authentication/logout",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <access-token>",
      "x-client-type": "web",
      "Content-Type": "application/json"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "revoked": true
    }
  }
}
```

For desktop and mobile clients, include the current `refreshToken` in the
request body if it should also be revoked server-side:

```json
{
  "refreshToken": "<redacted>"
}
```

### `POST /api/v1/authentication/login`

**Description:** Authenticates a business user with email and password, then
returns their profile and active business memberships. An access token includes
business/role claims for the active business membership.
**Auth:** public. **Rate limit:** 100 requests per hour, with dynamic
adjustment enabled. **Errors:** 400 for invalid input, 401 for invalid
credentials or an inactive/unassigned terminal or missing active business membership, 429 when rate limited. Mobile/desktop requests missing `x-terminal-id` receive 400.
**Idempotency:** no; a login creates a new access token and may create a refresh
token.

`remember` is optional. For `mobile` and `desktop`, `x-terminal-id` is required and must identify an active terminal matching the user's business membership. Web clients may omit it; without the header, the token uses the membership's branch assignment (or no branch for a business-wide manager). If a web client supplies a terminal ID, it is validated and the token is bound to that terminal's branch. The JWT includes the user's name and business/branch
context; role claims are included when the membership has a role. A business
owner may have `roleId: null`; the response then has an empty effective
permission list because owners bypass endpoint role mappings. Non-owner
memberships must have a role. The JWT omits duplicate `userId`, email,
permissions, and terminal ID claims. Effective permissions for role-based
members are returned as a separate response field for the client to cache.
`x-client-type` may be `web`,
`desktop`, or `mobile`; if
omitted, it defaults to `web`. With `remember: true`, the response includes a
refresh token and the access token expires in `7d`; otherwise it expires in
`15m`. Web clients receive HTTP-only token cookies and the body omits token
fields. Mobile and desktop clients receive tokens in the JSON body.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/authentication/login",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Content-Type": "application/json",
      "x-client-type": "desktop",
      "x-terminal-id": "01234567-89ab-4cde-8f01-23456789abcd"
    },
    "body": {
      "email": "cashier@example.com",
      "password": "<redacted>",
      "remember": true
    }
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "accessToken": "<redacted>",
      "refreshToken": "<redacted>",
      "tokenType": "Bearer",
      "expiresIn": "7d",
      "user": {
        "id": "45fbee7a-f45f-4738-96bc-32f90a5e34b3",
        "email": "cashier@example.com",
        "name": "Cashier One"
      },
      "memberships": [
        {
          "businessId": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
          "branchId": "01234567-89ab-4cde-8f01-23456789abcd",
          "isOwner": false,
          "roleId": "9abcde01-2345-4f67-89ab-cdef01234567",
          "role": "Cashier",
          "roleVersion": 3
        }
      ],
      "effectivePermissions": ["inventory.create", "products.read"]
    }
  }
}
```

### `POST /api/v1/authentication/refresh`

**Description:** Rotates a user's refresh token and issues a new access token.
Web clients may send the refresh token in the `refresh_token` cookie; other
clients send it in the JSON body. **Auth:** public; possession of a valid
refresh token is required. **Rate limit:** none currently. **Errors:** 400 for
invalid headers (including a missing `x-terminal-id` for mobile/desktop), 401 for a missing/invalid refresh token, no active membership, or an inactive/unassigned terminal. **Idempotency:** no; tokens
rotate, so a refresh token should only be used once.

The `x-client-type` header controls web behavior. For web, the controller sets
new HTTP-only cookies and omits the tokens from the response body. For desktop
and mobile, tokens are returned in JSON. For mobile and desktop, `x-terminal-id` is required and must be active and match the user's membership. Web clients may omit it; refresh then uses the sole active membership and its assigned branch (or business-wide scope). A supplied terminal is still validated. The server issues a token with the current role ID and version. Owners with a role-free membership can also
refresh; their response has an empty effective-permission list and the token
omits role claims. Non-owners need an assigned role. The effective permission
snapshot is returned separately from the JWT so the client can refresh its
permission cache.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/authentication/refresh",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Content-Type": "application/json",
      "x-client-type": "mobile",
      "x-terminal-id": "01234567-89ab-4cde-8f01-23456789abcd"
    },
    "body": {
      "refreshToken": "<redacted>"
    }
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "accessToken": "<redacted>",
      "refreshToken": "<redacted>",
      "tokenType": "Bearer",
      "expiresIn": "15m",
      "user": {
        "id": "45fbee7a-f45f-4738-96bc-32f90a5e34b3",
        "email": "cashier@example.com",
        "name": "Cashier One"
      },
      "effectivePermissions": ["inventory.create", "products.read"]
    }
  }
}
```

### `GET /api/v1/authentication/me`

**Description:** Returns the signed-in user's profile, active business/branch
context, owner status, current role template and version, and JWT session
summary from the validated access token. `x-initial-load` defaults to `true`;
when true, the endpoint also returns effective permissions, using Redis first
and querying the role and endpoint configuration from the database on a cache
miss. When false, the permission field is omitted and no permission lookup is
performed. The profile fields continue to come from the JWT. For mobile and desktop, `x-terminal-id` is required; web clients may omit it. It is session metadata and is not revalidated by this endpoint. When omitted, `session.terminalId` is null. A
token without a business context can return a null active context and role. For
a role-free owner, `role_template` and `role_template_version` are null, and
initial-load permissions are an empty array.
**Auth:** signed-in
business user; platform-user tokens are rejected. **Rate limit:** 60 requests
per minute. **Permission:** no endpoint role required. **Errors:** 400 for
invalid headers, 401 for invalid or incomplete user claims, 429 when rate
limited. **Idempotency:** read-only.

```json
{
  "phase": 1,
  "endpoint": "GET /api/v1/authentication/me",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <access-token>",
      "x-client-type": "web",
      "x-initial-load": "true"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "user": {
        "id": "45fbee7a-f45f-4738-96bc-32f90a5e34b3",
        "name": "Cashier One"
      },
      "activeContext": {
        "businessId": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
        "branchId": "01234567-89ab-4cde-8f01-23456789abcd"
      },
      "is_owner": false,
      "role_template": "9abcde01-2345-4f67-89ab-cdef01234567",
      "role_template_version": "3",
      "effectivePermissions": ["inventory.create", "products.read"],
      "session": {
        "clientType": "web",
        "terminalId": null,
        "issuedAt": "2026-11-13T02:15:00.000Z",
        "expiresAt": "2026-11-13T02:30:00.000Z",
        "expiresInSeconds": 900
      }
    }
  }
}
```

## Platform authentication

### `GET /api/v1/platform/businesses`

**Description:** Returns a paginated, newest-first directory of businesses
registered on the platform, including both active and inactive businesses.
**Path:** `GET /api/v1/platform/businesses` is canonical. `GET /api/v1/platform` is a
deprecated alias served by the same handler and will be removed.
The response contains basic business and primary contact details and does not
include PAN values or document URLs. **Auth:** signed-in platform manager
(platform-user JWT); `Authorization` and `x-client-type` headers are required,
and `x-client-type` must be `web`, `desktop`, or `mobile`. **Errors:** 400 for
invalid pagination or client-type headers; 401 when the access token is missing
or invalid; 403 for a non-platform user. **Audit:** none for this read.
**Pagination:** `page` defaults to 1;
`limit` defaults to 20 and is capped at 100. **Success:** 200.

```json
{
  "phase": 1,
  "endpoint": "GET /api/v1/platform/businesses",
  "requestData": {
    "pathParams": {},
    "queryParams": {
      "page": 1,
      "limit": 20
    },
    "headers": {
      "Authorization": "Bearer <platform-access-token>",
      "x-client-type": "web"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "data": [
        {
          "id": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
          "legalName": "Example Retail Pvt. Ltd.",
          "displayName": "Example Retail",
          "isActive": true,
          "primaryContactNumber": "+9779812345678",
          "primaryContactEmail": "owner@example.com",
          "createdAt": "2026-11-13T02:15:00.000Z",
          "updatedAt": "2026-11-13T02:15:00.000Z"
        },
        {
          "id": "a8c6dd8d-2f52-4f52-87a1-5e8187423d56",
          "legalName": "Example Inactive Ltd.",
          "displayName": "Example Inactive",
          "isActive": false,
          "primaryContactNumber": "+9779812345679",
          "primaryContactEmail": "inactive@example.com",
          "createdAt": "2026-11-12T02:15:00.000Z",
          "updatedAt": "2026-11-12T02:15:00.000Z"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 20,
        "total": 2,
        "totalPages": 1
      }
    }
  }
}
```

### `GET /api/v1/platform/business/{business_id}`

**Description:** Returns the selected business, all of its branches (active and
inactive), and all business memberships (active and inactive). Memberships
include the associated user, role, and branch when present. **Auth:** signed-in
platform manager (platform-user JWT); `Authorization` and `x-client-type`
headers are required, and `x-client-type` must be `web`, `desktop`, or
`mobile`. **Audit:** none for this read. **Errors:** 400 for an invalid business
UUID or client-type header; 401 when the access token is missing or invalid; 403
for a non-platform user; 404 when the business does not exist. **Success:** 200.

```json
{
  "phase": 1,
  "endpoint": "GET /api/v1/platform/business/{business_id}",
  "requestData": {
    "pathParams": {
      "business_id": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56"
    },
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <platform-access-token>",
      "x-client-type": "web"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "business": {
        "id": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
        "legalName": "Example Retail Pvt. Ltd.",
        "displayName": "Example Retail",
        "pan": "<business-pan>",
        "address": "Main Street, Kathmandu",
        "addressDetails": {
          "country": "NP",
          "city": "Kathmandu",
          "postalCode": "44600",
          "addressLine1": "Main Street",
          "addressLine2": null
        },
        "documents": {},
        "primaryContactNumber": "+9779812345678",
        "primaryContactEmail": "owner@example.com",
        "isActive": true,
        "createdBy": "a8c6dd8d-2f52-4f52-87a1-5e8187423d56",
        "createdAt": "2026-11-13T02:15:00.000Z",
        "updatedAt": "2026-11-13T02:15:00.000Z"
      },
      "branches": [
        {
          "id": "01234567-89ab-4cde-8f01-23456789abcd",
          "businessId": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
          "name": "Main Branch",
          "code": "MAIN",
          "address": "Main Street",
          "contactNumber": "+9779812345678",
          "isActive": true,
          "createdAt": "2026-11-13T02:15:00.000Z",
          "updatedAt": "2026-11-13T02:15:00.000Z"
        }
      ],
      "memberships": [
        {
          "id": "c8c6dd8d-2f52-4f52-87a1-5e8187423d56",
          "isOwner": true,
          "isActive": true,
          "branchId": null,
          "roleId": null,
          "createdAt": "2026-11-13T02:15:00.000Z",
          "updatedAt": "2026-11-13T02:15:00.000Z",
          "user": {
            "id": "d8c6dd8d-2f52-4f52-87a1-5e8187423d56",
            "email": "owner@example.com",
            "name": "Example Owner",
            "status": "active"
          },
          "role": null,
          "branch": null
        }
      ]
    }
  }
}
```

**Console additions:** each item of `GET /platform/businesses` also returns `city`, `country` (from `addressDetails`, nullable), `branchCount` and `terminalCounts` (`total`, `active`, `inactive`, `maintenance`, `revoked`). `GET /platform/business/{business_id}`: each branch also has `managerName` (active `branch-manager` member, else null) and `terminalCounts`. `GET /platform/business/{business_id}/{branch_id}`: `terminalCounts` includes `revoked`, each terminal carries `lastActiveAt`.


### `POST /api/v1/platform/businesses/request`

**Description:** Submits a public business workspace provisioning request for
platform team verification. Send the application fields and all three document
files in a single multipart request. The server uploads documents to private,
authenticated Cloudinary storage and saves their IDs and secure URLs with the
application. **Auth:** public; only `x-client-type: web` is accepted.
**Rate limit:** 5 requests per hour. **Errors:** 400 for invalid request data,
missing/unsupported files, or a non-web client; 413 when a file exceeds 10 MB;
429 when rate limited; 500 for storage/database failures. **Idempotency:** no;
each accepted call creates a separate pending request. **Success:** 201.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/platform/businesses/request",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "X-Client-Type": "web",
      "Content-Type": "multipart/form-data"
    },
    "body": {
      "legalName": "Example Retail Pvt. Ltd.",
      "displayName": "Example Retail",
      "country": "NP",
      "city": "Kathmandu",
      "postalCode": "123123123",
      "addressLine1": "Address line 1",
      "addressLine2": "Address line 2",
      "primaryContactName": "Example Owner",
      "primaryContactEmail": "owner@example.com",
      "primaryContactPhone": "+9779812345678",
      "panCardFront": "<JPEG, PNG, or PDF binary; maximum 10 MB>",
      "panCardBack": "<JPEG, PNG, or PDF binary; maximum 10 MB>",
      "businessRegistrationCertificate": "<JPEG, PNG, or PDF binary; maximum 10 MB>"
    }
  },
  "responseData": {
    "httpStatus": 201,
    "body": {
      "message": "Your request has been submitted. Our team will contact you for further process."
    }
  }
}
```

### `POST /api/v1/platform/businesses/create`

**Description:** Provisions a business after platform review of an existing
request. Creates the business inactive, creates its initial MAIN branch and an inactive terminal with a random activation code, approves and links the request, records an audit event, and queues a single-use owner redemption email containing redemption and initial terminal activation details. The email is sent asynchronously;
the API does not wait for delivery. The ownerâ€™s email defaults to the request
contact and may be overridden. PAN is required. **Auth:** signed-in platform
user; only `x-client-type: web` is accepted. **Rate limit:** 20 requests per
hour. **Errors:** 400 for invalid headers/body; 401 when signed out; 403 for a
non-platform user; 404 if the request does not exist; 409 for an already
provisioned request, duplicate PAN, or idempotency-key payload mismatch; 429
when rate limited. **Idempotency:** required; reuse of a key with the same
payload replays the original response. **Audit:** required. **Success:** 201.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/platform/businesses/create",
  "requestData": {
    "pathParams": {},
    "queryParams": {
      "requested_business_id": "4ab7a3c1-7451-459e-9e89-37a917628fee"
    },
    "headers": {
      "Authorization": "Bearer <platform-access-token>",
      "X-Client-Type": "web",
      "Idempotency-Key": "provision-business-req-1092",
      "Content-Type": "application/json"
    },
    "body": {
      "pan": "ABCDE1234F",
      "ownerEmail": "owner@example.com"
    }
  },
  "responseData": {
    "httpStatus": 201,
    "body": {
      "message": "Business Example Retail has been verified. Redeem code has been sent to owner.",
      "businessId": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
      "ownerActivationInvitationStatus": "queued"
    }
  }
}
```

### `POST /api/v1/platform/users/invite`

**Description:** Creates a platform-user invitation and queues a magic-link
email. The invite is stored with a SHA-256 token hash and expires after seven
days. The link opens
`PLATFORM_FRONTEND_BASE_URL/accept-invitation?token=<token>` (the single-use token is only in the email; the database stores its SHA-256). **Auth:** signed-in platform
user; `x-client-type` must be `web`, `desktop`, or `mobile`. **Errors:** 400
for invalid body or headers; 401 when signed out; 403 for a non-platform user;
409 if the email already belongs to a platform user, has an open invite, or the
idempotency key is in use with a different payload; 429 when rate limited.
**Rate limit:** 20 invitations per hour.
**Idempotency:** required via `x-idempotency-key`; reuse with the same payload
replays the original response. **Success:** 200.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/platform/users/invite",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <platform-access-token>",
      "Content-Type": "application/json",
      "x-client-type": "web",
      "x-idempotency-key": "platform-user-inv-123"
    },
    "body": {
      "name": "Jane Manager",
      "email": "jane@example.com"
    }
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "message": "Invite sent to Jane Manager"
    }
  }
}
```

### `POST /api/v1/authentication/register-owner`

**Description:** Registers the invited business owner using the emailed,
single-use redemption code. Creates a new user or verifies the password for an
existing account, adds an owner membership with no role and no branch
assignment, then activates the business. It does **not** activate any terminal: the initial terminal stays `inactive` and is activated later by the desktop app with its terminal code (`POST /businesses/{businessId}/branches/{branchId}/terminals/activate`). The body takes `email`, `name`, `password`, `redeemCode`, `businessId` only.
**Auth:** public; only `x-client-type: web` is accepted. **Rate limit:** 10
requests per hour. **Errors:** 400 for invalid registration data or client
type; 401 for an invalid, expired, consumed, email-mismatched code or invalid
existing-account password; 409 if already activated or already a member; 429
when rate limited. **Idempotency:** no; the single-use code makes registration
one-time. **Success:** 201.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/authentication/register-owner",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "X-Client-Type": "web",
      "Content-Type": "application/json"
    },
    "body": {
      "email": "owner@example.com",
      "name": "Example Owner",
      "password": "<redacted>",
      "redeemCode": "<code-from-email>",
      "businessId": "<business-id-from-email>"
    }
  },
  "responseData": {
    "httpStatus": 201,
    "body": {
      "message": "Owner account registered and business activated.",
      "userId": "45fbee7a-f45f-4738-96bc-32f90a5e34b3",
      "businessId": "8b6dd8d2-53d4-4f52-87a1-5e8187423d56",
      "isOwner": true,
      "roleId": null,
      "branchId": null
    }
  }
}
```

### `POST /api/v1/platform/user/login`

**Description:** Authenticates a platform user from `platform_users` and issues
a platform access/refresh session. `x-client-type` takes precedence over the
optional body `client_type`. If both are omitted, web behavior is used.
**Auth:** public. **Rate limit:** 20 requests per minute. **Errors:** 400 for
invalid body/client type, 401 for invalid credentials, 429 when rate limited.
**Idempotency:** no; login creates a new session.

Web clients receive HTTP-only cookies and a body without tokens. Mobile and
desktop clients receive both tokens in JSON.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/platform/user/login",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "Content-Type": "application/json",
      "x-client-type": "mobile"
    },
    "body": {
      "email": "platformmanager@example.com",
      "password": "<redacted>"
    }
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "accessToken": "<redacted>",
      "refreshToken": "<redacted>",
      "tokenType": "Bearer",
      "expiresIn": 900,
      "user": {
        "id": "45fbee7a-f45f-4738-96bc-32f90a5e34b3",
        "displayName": "Test Platform Manager"
      },
      "isPlatform": true,
      "isBootstrap": true
    }
  }
}
```

### `POST /api/v1/platform/user/refresh`

**Description:** Rotates a platform user's refresh token and issues a new
platform access token. `x-client-type` is required. Mobile/desktop clients send
`refresh-token`; web clients can send it in the header or use the
`refresh_token` cookie. **Auth:** public; a valid refresh token is required.
**Rate limit:** 60 requests per minute. **Errors:** 400 for invalid/missing
client type, 401 for a missing/invalid refresh token or inactive user, 429 when
rate limited. **Idempotency:** no; tokens rotate.

For web, new HTTP-only cookies are set and the response body omits token fields.
Mobile/desktop receive tokens in the response body.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/platform/user/refresh",
  "requestData": {
    "pathParams": {},
    "queryParams": null,
    "headers": {
      "x-client-type": "mobile",
      "refresh-token": "<redacted>"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "accessToken": "<redacted>",
      "refreshToken": "<redacted>",
      "tokenType": "Bearer",
      "expiresIn": 900,
      "user": {
        "id": "45fbee7a-f45f-4738-96bc-32f90a5e34b3",
        "displayName": "Test Platform Manager"
      },
      "isPlatform": true,
      "isBootstrap": true
    }
  }
}
```

## Notes for API consumers

- `Authorization: Bearer <access-token>` is used for private routes. For web
  requests, the JWT guard can also read the `access_token` cookie when
  `x-client-type: web` is supplied.
- User login reads `client_type` from the JSON body. Platform login prefers the
  `x-client-type` header and falls back to the optional body field.
- Business routes with `:businessId` require permissions (`@RequiredPermission`),
  decided in the database by `app.has_permission` (owner, branch scope,
  allow/deny overrides, role grants). Denials are one generic 403; a malformed
  `:businessId`/`:branchId` is 400. See `src/authorization/README.md`.
- Platform routes require platform permissions derived from the staff member's
  platform role (`admin`, `manager`, `support`; bootstrap acts as admin).
- `@RateLimit` limits are enforced by the global rate-limit guard. Routes with
  no `@RateLimit` decorator have no route-specific limit.
## GET /api/v1/businesses/{businessId}

**Description:** Returns the business profile and current activation state.
**Auth:** `business:read` in that business (the owner, or a member whose role or
overrides grant it). Platform tokens are denied.
**Headers:** `Authorization: Bearer <owner-access-token>` and optional
`x-client-type: web|desktop|mobile` (used by client-specific authentication
behavior; not a business selector). **Errors:** 400 for an invalid UUID, 401 for
missing/invalid authentication, 403 without `business:read` in that
business, and 404 when the business does not exist. PAN and registration
document references are not returned.

```json
{
  "phase": 1,
  "endpoint": "GET /businesses/{businessId}",
  "requestData": {
    "pathParams": { "businessId": "00000000-0000-4000-8000-000000000001" },
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <owner-access-token>",
      "x-client-type": "desktop"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "id": "00000000-0000-4000-8000-000000000001",
      "legalName": "Example Trading Pvt Ltd",
      "displayName": "Example Trading",
      "address": "Main Street, Kathmandu",
      "addressDetails": {
        "country": "NP",
        "city": "Kathmandu",
        "postalCode": "44600",
        "addressLine1": "Main Street",
        "addressLine2": null
      },
      "primaryContactNumber": "+977-1-5550100",
      "primaryContactEmail": "owner@example.com",
      "isActive": true,
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  }
}
```

## PATCH /api/v1/businesses/{businessId}

**Description:** Updates approved business profile fields and optionally replaces
business documents. **Auth:** `business:update` in the path business (owner and
admins by default). **Headers:**
`Authorization: Bearer <owner-access-token>`, `Idempotency-Key`, and
`x-client-type: web|desktop|mobile`. Use multipart form data; the client must set
the multipart boundary. **Permitted fields:** `reason` (required), `displayName`,
`country`, `city`, `postalCode`, `addressLine1`, `addressLine2`,
`primaryContactNumber`, and `primaryContactEmail`. Optional files:
`panCardFront`, `panCardBack`, `businessRegistrationCertificate` (one per field,
up to 10 MB each). Profile address fields update `addressDetails` and keep the
legacy `address` column synchronized. PAN, legal name, active status, identifiers,
and system timestamps are prohibited. **Idempotency:** the same owner, business,
key, and request payload replays the original response for seven days; reusing a
key with a different payload or an in-progress request returns 409. The key hash
includes uploaded file contents. **Audit:** profile changes and their audit event
are committed in the same database transaction; the required reason and before /
after profile values are recorded. Document audit metadata records changed file
field names, not document URLs. **Errors:** 403 for non-owners or business mismatch;
400 for an invalid business UUID or missing/invalid required headers; 404 for a
missing business; 409 for idempotency conflicts; 413 for a file larger than
10 MB; 422 for invalid or prohibited fields, missing reason, incomplete address
or documents, or an empty update; 503 if the idempotency service is unavailable.

```json
{
  "phase": 1,
  "endpoint": "PATCH /businesses/{businessId}",
  "requestData": {
    "pathParams": { "businessId": "00000000-0000-4000-8000-000000000001" },
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <owner-access-token>",
      "Content-Type": "multipart/form-data; boundary=<generated-by-client>",
      "Idempotency-Key": "idem_sample_001",
      "x-client-type": "desktop"
    },
    "body": {
      "reason": "Approved operation",
      "displayName": "Example Trading",
      "primaryContactEmail": "owner@example.com",
      "panCardFront": "<file part; optional>",
      "panCardBack": "<file part; optional>",
      "businessRegistrationCertificate": "<file part; optional>"
    }
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "businessId": "00000000-0000-4000-8000-000000000001",
      "updatedAt": "2026-01-01T00:00:00.000Z",
      "changedFields": {
        "displayName": "Example Trading",
        "primaryContactEmail": "owner@example.com",
        "documents": ["panCard.frontImage"]
      }
    }
  }
}
```


## GET /api/v1/businesses/{businessId}/branches

**Description:** Lists business branches with their current operational status.
**Auth:** `branch:read` in the business (the owner, or a member whose role or
overrides grant it). A branch-scoped membership sees only its assigned branch; a membership with a null
branch assignment and the owner see all branches in the business. Platform users
are denied. **Headers:** `Authorization: Bearer <access-token>` and optional
`x-client-type: web|desktop|mobile` (required when using the web access-token
cookie). **Query:** optional timezone-aware ISO `from` and `to` filter `createdAt`
inclusively; `from` must not be after `to`. `limit` defaults to 50 and must be
1–100. `cursor` is an opaque cursor returned by the previous page and is bound to
the same business, date range, and membership scope. **Ordering:** newest branch
first by `createdAt`, then `id`; pagination uses a stable keyset cursor.
**Response:** `items` contains `id`, `name`, `code`, `address`, `contactNumber`,
`status` (`active` or `inactive`), `createdAt`, and `updatedAt`. `nextCursor` is
null on the last page. Status is current; the database does not retain status
history. **Audit:** none for this read. **Errors:** 400 for an invalid business
UUID, date range, limit, or cursor; 401 for authentication failure; 403 for
wrong-business, platform, inactive membership, missing role assignment, or
unconfigured `branches.read`; 503 for an unexpected database failure.

```json
{
  "phase": 1,
  "endpoint": "GET /businesses/{businessId}/branches",
  "requestData": {
    "pathParams": { "businessId": "00000000-0000-4000-8000-000000000001" },
    "queryParams": {
      "from": "2026-10-01T00:00:00+05:45",
      "to": "2026-10-29T23:59:59+05:45",
      "limit": 50,
      "cursor": null
    },
    "headers": {
      "Authorization": "Bearer <access-token>",
      "x-client-type": "desktop"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "items": [
        {
          "id": "00000000-0000-4000-8000-000000000002",
          "name": "Main Branch",
          "code": "MAIN",
          "address": "Main Street, Kathmandu",
          "contactNumber": "+977-1-5550100",
          "status": "active",
          "createdAt": "2026-10-15T12:00:00.000Z",
          "updatedAt": "2026-10-16T12:00:00.000Z"
        }
      ],
      "nextCursor": null
    }
  }
}
```

## GET /api/v1/businesses/{businessId}/branches/{branchId}

**Description:** Reads a branch profile and current operational summary.
**Auth:** `branch:read` at that branch. A branch-scoped member (or one whose role
is limited to a branch) gets 403 for other branches; a business-wide member and
the owner can read any branch in the business. Platform users are denied.
**Headers:** `Authorization: Bearer <access-token>` and optional
`x-client-type: web|desktop|mobile` (required when using the web access-token
cookie). **Response:** `branch` contains `id`, `businessId`, `name`, `code`,
`address`, `contactNumber`, current `status`, `createdAt`, and `updatedAt`.
`summary.terminals` contains counts by `active`, `inactive`, and `maintenance`
plus `total`. `summary.members` contains active and inactive membership counts
directly assigned to this branch plus `total`; business-wide memberships are
excluded. Counts reflect current state. **Audit:** none for this read.
**Errors:** 401 for authentication failure; 403 for wrong-business, platform,
inactive membership, or missing role permission; 404 when the branch does not
exist in the requested business or is outside the member's branch scope; 503
for an unexpected database failure.

```json
{
  "phase": 1,
  "endpoint": "GET /businesses/{businessId}/branches/{branchId}",
  "requestData": {
    "pathParams": {
      "businessId": "00000000-0000-4000-8000-000000000001",
      "branchId": "00000000-0000-4000-8000-000000000002"
    },
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <access-token>",
      "x-client-type": "desktop"
    },
    "body": null
  },
  "responseData": {
    "httpStatus": 200,
    "body": {
      "branch": {
        "id": "00000000-0000-4000-8000-000000000002",
        "businessId": "00000000-0000-4000-8000-000000000001",
        "name": "Main Branch",
        "code": "MAIN",
        "address": "Main Street, Kathmandu",
        "contactNumber": "+977-1-5550100",
        "status": "active",
        "createdAt": "2026-10-15T12:00:00.000Z",
        "updatedAt": "2026-10-16T12:00:00.000Z"
      },
      "summary": {
        "terminals": {
          "active": 2,
          "inactive": 0,
          "maintenance": 1,
          "total": 3
        },
        "members": { "active": 4, "inactive": 1, "total": 5 }
      }
    }
  }
}
```

### `GET /api/v1/platform/businesses/{businessId}/audit-logs`  (`platform:audit:read`)

**Description:** Newest-first keyset page of everything recorded about a business: platform staff actions (`platform_audit_logs`, matched by `business_id`; branch/terminal via `metadata.branchId` / `initialBranchId` / `terminalIds`) merged with `access_logs`. **Auth:** platform token (all roles); `x-client-type` web/mobile/desktop. **Query:** `branchId`, `terminalId`, `action` (exact; platform action or access event type), `from`, `to` (ISO with timezone), `limit` (1-100, default 20), `cursor` (bound to the filters; a cursor from other filters is 400). **Errors:** 400, 401, 403, 404 unknown business. Reads are not audited.

```json
{
  "responseData": {
    "httpStatus": 200,
    "body": {
      "items": [
        { "id": "00000000-0000-4000-8000-000000000020", "source": "platform", "action": "branch.created", "actor": "Staff Name", "endpointPath": "/platform/businesses/:businessId/branches", "httpMethod": "POST", "responseStatus": 201, "terminalId": null, "branchId": "00000000-0000-4000-8000-000000000002", "createdAt": "2026-01-01T00:00:00.000Z", "metadata": { "branchId": "00000000-0000-4000-8000-000000000002" } }
      ],
      "nextCursor": null
    }
  }
}
```

### `POST /api/v1/businesses/{businessId}/branches/{branchId}/terminals/activate`

**Description:** Activates an inactive terminal using its emailed activation code. Requires `terminal:activate` at that branch (owners, admins, and branch managers of that branch by default). Business ID and branch ID scope the code to one terminal; the response carries a one-time `deviceKey` that binds the terminal to the activating machine (see "Round 2"); activating an already activated terminal is a 409. **Auth:** `terminal:activate` at the branch. **Errors:** 403 without that permission (including other branches or businesses); 404 if the business, branch, terminal, or code combination does not match; 409 `Terminal is already activated on another device` (active or maintenance) or `Terminal cannot be activated` (revoked). Activation is audited and the activation code is excluded from audit metadata.

```json
{
  "phase": 1,
  "endpoint": "POST /api/v1/businesses/{businessId}/branches/{branchId}/terminals/activate",
  "requestData": {
    "pathParams": { "businessId": "<business-id>", "branchId": "<branch-id>" },
    "queryParams": null,
    "headers": {
      "Authorization": "Bearer <owner-access-token>",
      "Content-Type": "application/json",
      "x-client-type": "web"
    },
    "body": { "terminalCode": "POS-<activation-code-from-email>" }
  },
  "responseData": {
    "httpStatus": 200,
    "body": { "id": "<terminal-id>", "name": "Counter One", "terminalCode": "POS-<activation-code>", "status": "active", "deviceKey": "<43-char base64url, shown once>" }
  }
}
```

---

# Round 1 endpoints

> **Status: implemented (Round 1).** The shapes below were written first as the
> planned contract and shipped unchanged; they are verified by e2e and database
> specs (`test/**/platform-admin`, `terminals-audit`, `terminal-login`, `health`).
> Paths include the global `/api/v1` prefix.
> All errors use `{ statusCode, error, message, requestId }`. Timestamps are ISO-8601 UTC.
> Lists use keyset pagination: `?limit` (1-100) and `?cursor` (opaque, from the previous
> page's `nextCursor`); the response is `{ items, nextCursor }` and `nextCursor` is `null`
> on the last page. A cursor is bound to the filters it was issued for.

## Health (public, not throttled)

| Route | Result |
| --- | --- |
| `GET /api/v1/health/live` | `200 { "status": "ok" }`. Process is up; checks no dependency. |
| `GET /api/v1/health/ready` | `200 { "status": "ok", "checks": { "database": "up", "redis": "up" } }`. If any dependency fails: `503 { "status": "error", "checks": { "database": "up" \| "down", "redis": "up" \| "down" } }` (probe-shaped body, not the standard error body). |

## Platform (Fortis staff; platform access token; `@RequiredPlatformPermission`)

New platform permissions. Roles: `admin` has all of them; `manager` and `support` as shown.

| Permission | admin | manager | support |
| --- | --- | --- | --- |
| `platform:dashboard:read` | yes | yes | yes |
| `platform:business-request:read` | yes | yes | yes |
| `platform:business-request:review` | yes | yes | no |
| `platform:user:read` | yes | no | no |
| `platform:user:update` | yes | no | no |
| `platform:invitation:read` | yes | no | no |
| `platform:invitation:revoke` | yes | no | no |

### `GET /api/v1/platform/dashboard/summary`  (`platform:dashboard:read`)

```json
{
  "businesses": { "total": 12, "active": 9, "inactive": 3 },
  "businessRequests": { "pending": 4 },
  "branches": { "total": 20 },
  "terminals": { "total": 31, "active": 24, "inactive": 4, "maintenance": 2, "revoked": 1 },
  "platformUsers": { "total": 6, "active": 5 }
}
```

A business is `active` once its owner has registered (`business.is_active`).

### `GET /api/v1/platform/business-requests`  (`platform:business-request:read`)

Query: `status` (`pending` | `approved` | `rejected`, optional), `limit` (default 20), `cursor`. Newest first.

```json
{
  "items": [{
    "id": "uuid", "legalName": "Example Retail Pvt. Ltd.", "displayName": "Example Retail",
    "primaryContactName": "A", "primaryContactEmail": "a@example.com", "primaryContactPhone": "+977...",
    "address": { "country": "NP", "city": "Kathmandu", "postalCode": "44600", "addressLine1": "...", "addressLine2": null },
    "status": "pending", "reviewedAt": null, "reviewNotes": null,
    "provisionedBusinessId": null, "createdAt": "..."
  }],
  "nextCursor": null
}
```

### `GET /api/v1/platform/business-requests/{requestId}`  (`platform:business-request:read`)

Same item plus `reviewedBy` (platform user id or null) and
`documents: { panCardFront, panCardBack, businessRegistrationCertificate }` (each a URL string). 404 if unknown.

### `POST /api/v1/platform/business-requests/{requestId}/reject`  (`platform:business-request:review`)

Body `{ "notes": "string, 1-1000 chars" }`. `200` with the detail shape above and `status: "rejected"`.
`404` unknown request, `409` if the request is not `pending`. Audited in `platform_audit_logs`.

**Approve** is the existing `POST /api/v1/platform/businesses/create?requested_business_id={requestId}`
(`platform:business:provision`): it provisions the business and marks the request `approved` in one
transaction. There is deliberately no separate approve route, so a request can never be "approved"
without a business.

### `GET /api/v1/platform/users`  (`platform:user:read`)

Query: `status` (`active` | `disabled` | `suspended`), `role` (`admin` | `manager` | `support`), `limit`, `cursor`. Newest first.
`items[]`: `{ id, email, name, role, status, isBootstrap, createdAt }`.

### `PATCH /api/v1/platform/users/{platformUserId}`  (`platform:user:update`)

Body: at least one of `{ "role": "admin" | "manager" | "support", "status": "active" | "disabled" }`.
`200` with the updated item (shape above). Disabling ends all the user's sessions.
`400` empty body or invalid values, `404` unknown id.
`403` (generic) when: it is the caller's own account; the target is the bootstrap account; or the caller is
not the bootstrap account and the target is an admin or the new role is `admin`.

### `GET /api/v1/platform/users/invitations`  (`platform:invitation:read`)

Query: `status` (`open` | `accepted` | `revoked` | `expired`, optional; default all), `limit`, `cursor`. Newest first.
`items[]`: `{ id, email, inviteeName, role, status, expiresAt, createdAt, invitedByPlatformUserId }`.
The token is never returned.
Listing and revoking staff invitations are admin-only (`platform:invitation:*`); inviting stays `platform:user:invite`.

### `POST /api/v1/platform/users/invitations/{invitationId}/revoke`  (`platform:invitation:revoke`)

No body. `200 { "message": "Invitation revoked" }`. `404` unknown or not open (accepted, revoked or expired).

## Business terminals, audit logs, profile (business user token; `@RequiredPermission`)

These routes have only `:businessId`, so the permission check is business-wide: owners and business-wide
roles pass; branch-limited members (branch managers) get 403. Use the branch-scoped routes for them.

### `GET /api/v1/businesses/{businessId}/terminals`  (`terminal:read`)

Query: `branchId` (uuid, optional), `status` (`active` | `inactive` | `maintenance` | `revoked`), `limit`, `cursor`. Newest first.

```json
{ "items": [{
    "id": "uuid", "branchId": "uuid", "name": "Checkout 1",
    "terminalCode": null, "status": "active",
    "lastActiveAt": null, "revokedAt": null, "createdAt": "...", "updatedAt": "..."
}], "nextCursor": null }
```

`terminalCode` is the activation code and is returned only while `status` is `inactive`; otherwise `null`.

### `PATCH /api/v1/businesses/{businessId}/terminals/{terminalId}`  (`terminal:update`)

Body: at least one of `{ "name": "1-100 chars", "status": "active" | "maintenance" }`. `200` with one terminal item.
`404` unknown terminal; `409` when the terminal is `inactive` (activate it first) or `revoked`.

### `GET /api/v1/businesses/{businessId}/audit-logs`  (`audit:read`)

Query: `eventType`, `userId` (uuid), `terminalId` (uuid), `from`, `to` (ISO with timezone), `limit`, `cursor`. Newest first.
Source: the security/access trail (`access_logs`) of this business.

```json
{ "items": [{
    "id": "uuid", "eventType": "TERMINAL_ACTIVATED", "userId": "uuid|null", "terminalId": "uuid|null",
    "httpMethod": "POST", "endpointPath": "...", "responseStatus": 200, "requestId": "...",
    "clientType": "web", "ipAddress": "...", "userAgent": "...", "metadata": {}, "createdAt": "..."
}], "nextCursor": null }
```

### `PATCH /api/v1/authentication/me`  (`@SelfService`, business user token)

Body `{ "name": "1-100 chars, trimmed" }`. `200 { "user": { "id", "email", "name" } }`. Email changes are not supported
(they need verification). Audited as `USER_PROFILE_UPDATED`.

## Terminal sign-in (Electron desktop / POS)

### `POST /api/v1/authentication/terminal-login`  (public, strict throttle)

Headers: `X-Client-Type`: `desktop` | `android_pos` | `web_terminal` | `mobile` (required; `web` is rejected).
Body: `{ "email", "password", "terminalId": "uuid", "deviceKey": "43-char base64url", "remember"?: boolean }` (`deviceKey` required, see "Round 2").
Success `200`: same body as `POST /authentication/login` (`accessToken`, `refreshToken` for native clients (cookie for
`web_terminal`), `tokenType`, `expiresIn`, `user`, `memberships`, `effectivePermissions`) plus
`terminal: { "id", "branchId", "businessId" }`. The access token carries `businessId`, `branchId` and `terminalId`.
Every failure after the request is well-formed is one `401`: bad credentials, terminal unknown / not active / revoked, wrong or missing device key,
no membership covering the terminal's branch. Refresh uses `POST /authentication/refresh` with `X-Terminal-Id`;
it fails closed (401) once the terminal is revoked.

---

# Round 2: terminals are bound to one device

> **Status: contract for the device-binding change.** A terminal is activated once and
> bound to a secret `deviceKey` held only by the machine that activated it. Activating a
> second time, or signing in with the terminal id alone, no longer works.
> Replacing a machine means a manager resets the activation, then activates again.

## `POST /api/v1/businesses/{businessId}/branches/{branchId}/terminals/activate`  (`terminal:activate` at the branch)

Body `{ "terminalCode": "POS-..." }` (unchanged). Only an `inactive` terminal can be activated.

`200`:

```json
{
  "id": "uuid", "name": "Checkout 1", "terminalCode": "POS-...", "status": "active",
  "deviceKey": "43-character base64url string"
}
```

- `deviceKey` is returned **once**, in this response only. The server keeps only its SHA-256.
  The desktop app must store it (OS keychain / encrypted store) and send it on every terminal sign-in.
  It is never logged, audited, or returned by any list or read route.
- `409 "Terminal is already activated on another device"` when the terminal is already `active` or
  `maintenance`. There is no idempotent success any more.
- `409 "Terminal cannot be activated"` when it is `revoked` (revocation stays final). `404` unknown code.
- The first terminal of a new business is activated like any other: `POST /authentication/register-owner`
  leaves it `inactive` (no terminal fields in its request or response), and the desktop app activates it here
  with the terminal code from the provisioning email.

## `POST /api/v1/businesses/{businessId}/terminals/{terminalId}/reset-activation`  (`terminal:update`, business-wide)

No body. Moves an `active` or `maintenance` terminal back to `inactive`, clears its device binding
(`deviceKey` no longer works) and revokes every session bound to the terminal. Audited as
`TERMINAL_ACTIVATION_RESET`. `200` with the terminal item (as in the terminal list): `status: "inactive"`
and `terminalCode` visible again so the new machine can activate it.

- Resetting an `inactive` terminal is `200` and changes nothing (idempotent).
- `409` for a `revoked` terminal. `404` unknown terminal. `403` without `terminal:update`.
- Branch-limited members (branch managers) get 403 (business-wide check), as for the other terminal routes.

## `POST /api/v1/authentication/terminal-login`  (public, strict throttle)

Body gains a required field:
`{ "email", "password", "terminalId": "uuid", "deviceKey": "43-char base64url", "remember"?: boolean }`.
Everything else is unchanged. `400` when `deviceKey` is missing or malformed. One generic `401` (same body as
before, no session created) for: bad credentials, unknown / not-active / revoked terminal, a terminal with no
device binding, a wrong `deviceKey`, or a membership that does not cover the terminal's branch.
The key is compared in constant time.

`POST /api/v1/authentication/login` with `X-Terminal-Id` (non-web clients) is held to the same rule: it now also
needs the header `X-Device-Key`. Refresh (`X-Terminal-Id`) needs no key: the session is already bound.

## Migration note for existing data

Terminals that were `active` before this change have no device binding, so terminal sign-in returns 401 for them.
A manager resets each one once (`reset-activation`) and the machine activates it again to get its `deviceKey`.

---

# Round 3: platform `/me`

## `GET /api/v1/platform/user/me`  (signed-in platform user, platform audience)

The staff counterpart of `GET /authentication/me`. Business tokens are rejected (401), and platform tokens are
still rejected by `/authentication/me`. No permission is required beyond being signed-in staff (`@SelfService`).
Rate limit 60/min.

Headers: `Authorization: Bearer <platform access token>`. `x-initial-load`: `true` | `false`, default `true`
(same parsing as `/authentication/me`; any other value is `400`). `x-client-type` and `x-terminal-id` are not used.

`200` with `x-initial-load: true` (or no header):

```json
{
  "user": { "id": "uuid", "name": "Staff Name", "email": "staff@fortis.example" },
  "role": "admin | manager | support",
  "status": "active",
  "isBootstrap": false,
  "effectivePermissions": ["platform:business:read", "platform:dashboard:read"],
  "session": {
    "issuedAt": "2026-01-01T10:00:00.000Z",
    "expiresAt": "2026-01-01T10:15:00.000Z",
    "expiresInSeconds": 540
  }
}
```

With `x-initial-load: false` the body is identical **without `effectivePermissions`**, and no permission lookup runs.

Rules:
- The account row is re-read on every call. A disabled or deleted account gets `401` (so a stale access token stops
  working here before it expires), for both header values.
- `role` and `effectivePermissions` come from the account's current database role, not from the token. A bootstrap
  account acts as `admin`. Permissions are the keys of that role in `PLATFORM_ROLE_PERMISSIONS`, sorted.
  (Route guards still read the role from the token until it expires, at most 15 minutes.)
- There is no role or permission version for platform users (roles are a fixed mapping in code), so no
  `permissionsVersion` is returned. Clients compare `role` instead.
- `session.issuedAt` / `expiresAt` / `expiresInSeconds` come from the access token (`null` when absent).
- Errors: `400` invalid `x-initial-load`; `401` missing / invalid / business token or inactive account; `429`.

# Round 4: service requests, payments and pricing

Branches and terminals are no longer created or revoked directly. A business asks for them with a service request;
paid requests are provisioned by Fortis staff once payment is verified, and revocations are approved by staff.
Removed: `POST /businesses/{businessId}/terminals/{terminalId}/revoke` (`terminal:revoke` no longer exists),
`POST /platform/businesses/{businessId}/branches` and `POST /platform/businesses/{businessId}/branches/{branchId}/terminals`.

All routes below require `x-client-type: web`. Creating a request and starting a payment also require an `Idempotency-Key`
header (repeating a key replays the first response). Amounts are integers in paisa, currency `NPR`, computed by the server
from the price list and snapshotted on the request.

**ServiceRequest:** `{ id, businessId, businessName, kind, status, paymentStatus, payload, amountPaisa, currency, createdAt, updatedAt, reviewedAt, reviewNotes, requestedBy: { id, name } | null, paidAt }`.
`kind`: `branch_create` | `terminal_create` | `terminal_revoke` | `branch_revoke`. `status`: `awaiting_payment` | `paid` | `provisioned` | `completed` | `rejected` | `cancelled`.
`paymentStatus`: `unpaid` | `initiated` | `paid` | `failed`. Revocation requests cost 0, are created as `paid` and wait for platform review.
Branch price + terminal price x terminal count for `branch_create`; terminal price x count for `terminal_create`.

## Business routes (business user token)

| Route | Permission | Notes |
| --- | --- | --- |
| `GET /api/v1/businesses/{businessId}/pricing` | `request:read` | `{ items: [{ item: "branch" \| "terminal", amountPaisa, currency }] }` |
| `POST /api/v1/businesses/{businessId}/service-requests` | `request:create` | `201`. Body by `kind`: `branch_create` `{ branch: { name (max 160), code (max 32, uppercased), address? (max 255), contactNumber? (max 32), terminalNames[1..20] } }`, `terminal_create` `{ branchId, terminalNames[1..20] }`, `terminal_revoke` `{ terminalId, reason (10..500) }`, `branch_revoke` `{ branchId, reason }`. `404` target not in the business, `409` duplicate branch code or an open revoke request for the same target |
| `GET /api/v1/businesses/{businessId}/service-requests` | `request:read` | Keyset (`limit`, `cursor`); filters `kind`, `status`. `{ items, nextCursor }` |
| `GET /api/v1/businesses/{businessId}/service-requests/{requestId}` | `request:read` | `404` unknown or other business |
| `POST .../service-requests/{requestId}/cancel` | `request:create` | Only while `awaiting_payment`; repeating is `200`; `409` otherwise |
| `POST .../service-requests/{requestId}/payments` | `request:create` | Body `{ provider: "esewa" \| "khalti" \| "fonepay" }`. `201 { paymentId, provider, method, url, fields }`: send the browser to `url` (`GET`) or POST `fields` to it. `409` free or already paid, `502` provider unreachable, `503` provider not configured |
| `POST .../service-requests/{requestId}/payments/{paymentId}/verify` | `request:create` | Body `{ params }` (what the provider returned to the browser). `200 { payment: { id, status }, request }`. The server verifies with the provider and compares reference and amount; only then is the request marked paid. Safe to repeat |

## Platform routes (platform token)

| Route | Platform permission | Notes |
| --- | --- | --- |
| `GET /api/v1/platform/service-requests` | `platform:service-request:read` | Keyset; filters `kind`, `status`, `paid` (true/false) |
| `GET /api/v1/platform/service-requests/{id}` | `platform:service-request:read` | `404` unknown |
| `POST /api/v1/platform/service-requests/{id}/provision` | `platform:service-request:review` and `platform:branch:create` / `platform:terminal:create` | `402` unpaid, `409` wrong state or duplicate code; repeating returns the provisioned request without creating anything again |
| `POST /api/v1/platform/service-requests/{id}/approve-revoke` | `platform:service-request:review` | Revokes the terminal, or deactivates the branch and revokes its terminals; ends their sessions. Idempotent |
| `POST /api/v1/platform/service-requests/{id}/reject` | `platform:service-request:review` | Body `{ notes (3..1000) }`; a paid request needs a manual refund (audited) |
| `GET /api/v1/platform/pricing` | `platform:pricing:read` | Same shape as the business price list, plus `updatedAt` |
| `PUT /api/v1/platform/pricing` | `platform:pricing:manage` | Body `{ items: [{ item, amountPaisa >= 0 }] }`, audited as `pricing.updated`; existing requests keep their snapshot |

Roles: `request:create` and `request:read` go to admin and branch-manager (owner passes everything; these are business-wide checks, so branch-limited members are denied).
Platform: admin has all four new permissions; manager has request read/review and pricing read; support has request read and pricing read.
