import z from "zod";

export const registerSchema = z.object({
  body: z.object({
    name: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Name is required";
          } else if (iss?.code === "invalid_type") {
            return "Name must be a string";
          }
        },
      })
      .min(2, "Name must be two or more characters long"),
    email: z.email({
      error: (iss) => {
        if (!iss?.input) {
          return "Email is required";
        } else if (iss?.code === "invalid_type") {
          return "Email must be a string";
        } else if (iss?.code === "invalid_format") {
          return "Please provide a valid email address";
        }
      },
    }),
    password: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Password is required";
          } else if (iss?.code === "invalid_type") {
            return "Password must be a string";
          }
        },
      })
      .min(6, "Password must be at least 6 characters long"),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.email({
      error: (iss) => {
        if (!iss?.input) {
          return "Email is required";
        } else if (iss?.code === "invalid_type") {
          return "Email must be a string";
        } else if (iss?.code === "invalid_format") {
          return "Please provide a valid email address";
        }
      },
    }),
    password: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Password is required";
          } else if (iss?.code === "invalid_type") {
            return "Password must be a string";
          }
        },
      })
      .min(6, "Password must be at least 6 characters long"),
  }),
});

export const updateMeSchema = z.object({
  body: z
    .object({
      name: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "First name must be a string";
            }
          },
        })
        .min(1)
        .optional(),
      email: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Email must be a string";
            }
          },
        })
        .email("Please provide a valid email address")
        .optional(),
      bio: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Bio must be a string";
            }
          },
        })
        .max(500, "Bio must be at most 500 characters long")
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const changeMyPasswordSchema = z.object({
  body: z.object({
    old_password: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Old password is required";
          } else if (iss?.code === "invalid_type") {
            return "Old password must be a string";
          }
        },
      })
      .min(6, "Old password must be at least 6 characters long"),
    new_password: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "New password is required";
          } else if (iss?.code === "invalid_type") {
            return "New password must be a string";
          }
        },
      })
      .min(6, "New password must be at least 6 characters long"),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refresh_token: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Refresh token is required";
          } else if (iss?.code === "invalid_type") {
            return "Refresh token must be a string";
          }
        },
      })
      .min(1, "Refresh token cannot be empty"),
  }),
});

const validUserFields = [
  "id",
  "name",
  "email",
  "bio",
  "role",
  "created_at",
  "updated_at",
];

export const getMeSchema = z.object({
  query: z.object({
    fields: z
      .string()
      .optional()
      .refine(
        (fields) => {
          if (!fields) return true;
          const requestedFields = fields
            .split(",")
            .map((f: string) => f.trim());
          const invalidFields = requestedFields.filter(
            (field: string) => !validUserFields.includes(field)
          );
          return invalidFields.length === 0;
        },
        {
          message: `Invalid field(s) requested. Valid fields are: ${validUserFields.join(
            ", "
          )}`,
        }
      ),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>["body"];
export type LoginInput = z.infer<typeof loginSchema>;
