import z from "zod";

// Valid news fields that can be requested
const validNewsFields = [
  "id",
  "title",
  "content",
  "slug",
  "author_id",
  "category_id",
  "is_featured",
  "published_at",
  "created_at",
  "updated_at",
];

export const createNewsSchema = z.object({
  body: z.object({
    title: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Title is required";
          } else if (iss?.code === "invalid_type") {
            return "Title must be a string";
          }
        },
      })
      .min(1, "Title cannot be empty"),
    content: z
      .string({
        error: (iss) => {
          if (!iss?.input) {
            return "Content is required";
          } else if (iss?.code === "invalid_type") {
            return "Content must be a string";
          }
        },
      })
      .min(1, "Content cannot be empty"),
    category_id: z
      .number({
        error: (iss) => {
          if (!iss?.input) {
            return "Category ID is required";
          } else if (iss?.code === "invalid_type") {
            return "Category ID must be a number";
          }
        },
      })
      .int("Category ID must be an integer")
      .positive("Category ID must be a positive number"),
    slug: z
      .string({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "Slug must be a string";
          }
        },
      })
      .min(1, "Slug cannot be empty")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must be lowercase and contain only letters, numbers, and hyphens"
      )
      .optional(),
    is_featured: z
      .boolean({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "is_featured must be a boolean";
          }
        },
      })
      .optional(),
    published_at: z
      .string({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "published_at must be a valid date string";
          }
        },
      })
      .datetime("published_at must be a valid ISO date string")
      .nullable()
      .optional(),
  }),
});

export const updateNewsSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z
    .object({
      title: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Title must be a string";
            }
          },
        })
        .min(1, "Title cannot be empty")
        .optional(),
      content: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Content must be a string";
            }
          },
        })
        .min(1, "Content cannot be empty")
        .optional(),
      category_id: z
        .number({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Category ID must be a number";
            }
          },
        })
        .int("Category ID must be an integer")
        .positive("Category ID must be a positive number")
        .optional(),
      slug: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Slug must be a string";
            }
          },
        })
        .min(1, "Slug cannot be empty")
        .regex(
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
          "Slug must be lowercase and contain only letters, numbers, and hyphens"
        )
        .optional(),
      is_featured: z
        .boolean({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "is_featured must be a boolean";
            }
          },
        })
        .optional(),
      published_at: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "published_at must be a valid date string";
            }
          },
        })
        .datetime("published_at must be a valid ISO date string")
        .nullable()
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const toggleFeaturedSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    is_featured: z.boolean({
      error: (iss) => {
        if (!iss?.input) {
          return "is_featured is required";
        } else if (iss?.code === "invalid_type") {
          return "is_featured must be a boolean";
        }
      },
    }),
  }),
});

export const publishNewsSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    published_at: z
      .string({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "published_at must be a valid date string";
          }
        },
      })
      .datetime("published_at must be a valid ISO date string")
      .nullable()
      .optional(),
  }),
});

export const getNewsQuerySchema = z.object({
  query: z.object({
    search: z.string().optional(),
    category_id: z.coerce.number().int().positive().optional(),
    author_id: z.coerce.number().int().positive().optional(),
    is_featured: z
      .string()
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),
    is_published: z
      .string()
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),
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
            (field: string) => !validNewsFields.includes(field)
          );
          return invalidFields.length === 0;
        },
        {
          message: `Invalid field(s) requested. Valid fields are: ${validNewsFields.join(
            ", "
          )}`,
        }
      ),
    page: z.coerce.number().int().positive().default(1).optional(),
    limit: z.coerce.number().int().positive().max(100).default(10).optional(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
  }),
});

export const getNewsByIdSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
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
            (field: string) => !validNewsFields.includes(field)
          );
          return invalidFields.length === 0;
        },
        {
          message: `Invalid field(s) requested. Valid fields are: ${validNewsFields.join(
            ", "
          )}`,
        }
      ),
  }),
});

export type GetNewsQuery = z.infer<typeof getNewsQuerySchema>["query"];
export type CreateNewsInput = z.infer<typeof createNewsSchema>["body"];
export type UpdateNewsInput = z.infer<typeof updateNewsSchema>["body"];
