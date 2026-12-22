-- CreateIndex
CREATE INDEX "Order_status_updatedAt_idx" ON "Order"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "Order_userId_status_idx" ON "Order"("userId", "status");

-- CreateIndex
CREATE INDEX "Product_isPublished_fulfillmentMode_isFeatured_createdAt_idx" ON "Product"("isPublished", "fulfillmentMode", "isFeatured", "createdAt");
