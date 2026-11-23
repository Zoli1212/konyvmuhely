-- A fifth shelf, for work that is neither practice nor science: fiction and
-- role-playing. Hand-written for the same reason as the last two: Prisma's
-- generated migration for an enum change drops and recreates the type, which
-- would take the column's data with it.
ALTER TYPE "BookCategory" ADD VALUE 'OTHER';
