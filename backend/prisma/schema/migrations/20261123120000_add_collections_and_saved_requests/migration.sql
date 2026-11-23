-- CreateCollection
CREATE TABLE "Collection" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

-- CreateSavedRequest
CREATE TABLE "SavedRequest" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "method" VARCHAR(10) NOT NULL,
    "url" VARCHAR(2048) NOT NULL,
    "headers" JSONB NOT NULL DEFAULT '{}',
    "body" TEXT,
    "collectionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SavedRequest_pkey" PRIMARY KEY ("id")
);

-- Create indexes
CREATE INDEX "Collection_userId_updatedAt_idx" ON "Collection"("userId", "updatedAt");
CREATE INDEX "SavedRequest_collectionId_updatedAt_idx" ON "SavedRequest"("collectionId", "updatedAt");

-- Add cascading ownership relations
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedRequest" ADD CONSTRAINT "SavedRequest_collectionId_fkey"
    FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
