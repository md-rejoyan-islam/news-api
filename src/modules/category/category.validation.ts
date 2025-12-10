import z from "zod";

// Valid category fields that can be requested
const validCategoryFields = [
  "id",
  "name",
  "description",
  "slug",
  "is_active",
  "parent_id",
  "created_at",
  "updated_at",
];

export const createCategorySchema = z.object({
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
      .min(1, "Name cannot be empty"),
    description: z
      .string({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "Description must be a string";
          }
        },
      })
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
    is_active: z
      .boolean({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "is_active must be a boolean";
          }
        },
      })
      .optional(),
    parent_id: z
      .number({
        error: (iss) => {
          if (iss?.input && iss?.code === "invalid_type") {
            return "parent_id must be a number";
          }
        },
      })
      .int("parent_id must be an integer")
      .positive("parent_id must be a positive number")
      .nullable()
      .optional(),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z
    .object({
      name: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Name must be a string";
            }
          },
        })
        .min(1, "Name cannot be empty")
        .optional(),
      description: z
        .string({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "Description must be a string";
            }
          },
        })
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
      is_active: z
        .boolean({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "is_active must be a boolean";
            }
          },
        })
        .optional(),
      parent_id: z
        .number({
          error: (iss) => {
            if (iss?.input && iss?.code === "invalid_type") {
              return "parent_id must be a number";
            }
          },
        })
        .int("parent_id must be an integer")
        .positive("parent_id must be a positive number")
        .nullable()
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const changeStatusSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    is_active: z.boolean({
      error: (iss) => {
        if (!iss?.input) {
          return "is_active is required";
        } else if (iss?.code === "invalid_type") {
          return "is_active must be a boolean";
        }
      },
    }),
  }),
});

export const getCategoriesQuerySchema = z.object({
  query: z.object({
    search: z.string().optional(),
    is_active: z
      .string()
      .optional()
      .transform((val) => {
        if (val === "true") return true;
        if (val === "false") return false;
        return undefined;
      }),
    parent_id: z.coerce.number().int().positive().optional(),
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
            (field: string) => !validCategoryFields.includes(field)
          );
          return invalidFields.length === 0;
        },
        {
          message: `Invalid field(s) requested. Valid fields are: ${validCategoryFields.join(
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

export const getCategoryByIdSchema = z.object({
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
            (field: string) => !validCategoryFields.includes(field)
          );
          return invalidFields.length === 0;
        },
        {
          message: `Invalid field(s) requested. Valid fields are: ${validCategoryFields.join(
            ", "
          )}`,
        }
      ),
  }),
});

export type GetCategoriesQuery = z.infer<
  typeof getCategoriesQuerySchema
>["query"];
export type CreateCategoryInput = z.infer<typeof createCategorySchema>["body"];
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>["body"];
