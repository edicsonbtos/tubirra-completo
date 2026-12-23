import { relations } from "drizzle-orm";
import { businesses, users, products, beerSessions, transactions } from "./schema";

export const businessesRelations = relations(businesses, ({ many }) => ({
  users: many(users),
  products: many(products),
  sessions: many(beerSessions),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  business: one(businesses, {
    fields: [users.businessId],
    references: [businesses.id],
  }),
  sessionsCreated: many(beerSessions),
  transactions: many(transactions),
}));

export const productsRelations = relations(products, ({ one }) => ({
  business: one(businesses, {
    fields: [products.businessId],
    references: [businesses.id],
  }),
}));

export const beerSessionsRelations = relations(beerSessions, ({ one, many }) => ({
  business: one(businesses, {
    fields: [beerSessions.businessId],
    references: [businesses.id],
  }),
  cashier: one(users, {
    fields: [beerSessions.cashierId],
    references: [users.id],
  }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  session: one(beerSessions, {
    fields: [transactions.sessionId],
    references: [beerSessions.id],
  }),
  operator: one(users, {
    fields: [transactions.operatorId],
    references: [users.id],
  }),
}));
