import {sql} from 'drizzle-orm';
import {sqliteTable,text,integer,index,uniqueIndex,primaryKey} from 'drizzle-orm/sqlite-core';
export const companies=sqliteTable('crm_companies',{deletedAt:text('deleted_at'),id:text('id').primaryKey(),owner:text('owner').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull() },t=>[index('crm_companies_owner').on(t.owner)]);
export const quotes=sqliteTable('crm_quotes',{deletedAt:text('deleted_at'),id:text('id').primaryKey(),owner:text('owner').notNull(),number:text('number').notNull(),customerId:text('customer_id').notNull(),stage:text('stage').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),pdfKey:text('pdf_key'),pdfFilename:text('pdf_filename'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()},t=>[index('crm_quotes_owner').on(t.owner),uniqueIndex('crm_quote_number').on(t.owner,t.number)]);
export const counters=sqliteTable('crm_counters',{owner:text('owner').notNull(),year:integer('year').notNull(),value:integer('value').notNull().default(0)},t=>[primaryKey({columns:[t.owner,t.year]})]);
export const assets=sqliteTable('crm_assets',{id:text('id').primaryKey(),owner:text('owner').notNull(),quoteId:text('quote_id'),key:text('key').notNull(),name:text('name').notNull(),kind:text('kind').notNull(),mime:text('mime').notNull(),size:integer('size').notNull(),createdAt:text('created_at').notNull()},t=>[index('crm_assets_owner').on(t.owner)]);
export const settings=sqliteTable('crm_settings',{owner:text('owner').primaryKey(),data:text('data').notNull(),revision:integer('revision').notNull().default(1)});
export const drafts=sqliteTable('crm_drafts',{owner:text('owner').primaryKey(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),updatedAt:text('updated_at').notNull()});
export const quoteDrafts=sqliteTable('crm_quote_drafts',{deletedAt:text('deleted_at'),owner:text('owner').notNull(),id:text('id').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),status:text('status').notNull().default('active'),quoteId:text('quote_id'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()},t=>[primaryKey({columns:[t.owner,t.id]}),index('crm_quote_drafts_owner_status').on(t.owner,t.status,t.updatedAt)]);

export const members=sqliteTable('workshop_members',{id:text('id').primaryKey(),owner:text('owner').notNull(),seedKey:text('seed_key'),subject:text('subject'),data:text('data').notNull(),revision:integer('revision').notNull().default(1)},t=>[uniqueIndex('members_identity').on(t.owner,t.subject),uniqueIndex('members_seed').on(t.owner,t.seedKey)]);
export const workshopParts=sqliteTable('workshop_parts',{deletedAt:text('deleted_at'),id:text('id').primaryKey(),owner:text('owner').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),updatedAt:text('updated_at').notNull(),createdAt:text('created_at').notNull()},t=>[index('workshop_parts_owner').on(t.owner,t.updatedAt)]);
export const workshopRoutes=sqliteTable('workshop_routes',{id:text('id').primaryKey(),owner:text('owner').notNull(),partId:text('part_id').notNull(),data:text('data').notNull(),authorId:text('author_id').notNull(),authorName:text('author_name').notNull(),createdAt:text('created_at').notNull()},t=>[index('workshop_routes_part').on(t.owner,t.partId,t.createdAt)]);
export const workshopLogins=sqliteTable('workshop_logins',{memberId:text('member_id').primaryKey(),owner:text('owner').notNull(),username:text('username').notNull(),hash:text('hash').notNull(),version:integer('version').notNull().default(1),mustChange:integer('must_change').notNull().default(1),updatedAt:integer('updated_at').notNull()},t=>[uniqueIndex('workshop_username').on(t.owner,t.username)]);
export const workshopSessions=sqliteTable('workshop_sessions',{tokenHash:text('token_hash').primaryKey(),owner:text('owner').notNull(),memberId:text('member_id').notNull(),nativeSubject:text('native_subject').notNull(),expiresAt:integer('expires_at').notNull(),credentialVersion:integer('credential_version').notNull()},t=>[index('workshop_sessions_member').on(t.owner,t.memberId)]);
export const workshopAttempts=sqliteTable('workshop_attempts',{owner:text('owner').notNull(),key:text('key').notNull(),count:integer('count').notNull(),windowAt:integer('window_at').notNull()},t=>[primaryKey({columns:[t.owner,t.key]})]);

export const erpWorkOrders=sqliteTable('erp_work_orders',{deletedAt:text('deleted_at'),id:text('id').primaryKey(),owner:text('owner').notNull(),number:text('number').notNull(),quoteId:text('quote_id').notNull(),lineId:text('line_id').notNull(),partId:text('part_id').notNull(),quantity:integer('quantity').notNull(),stage:text('stage').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),updatedAt:text('updated_at').notNull(),createdAt:text('created_at').notNull()},t=>[uniqueIndex('erp_work_number').on(t.owner,t.number),index('erp_work_source').on(t.owner,t.quoteId,t.lineId,t.stage),index('erp_work_updated').on(t.owner,t.updatedAt,t.id)]);
export const erpEvents=sqliteTable('erp_events',{owner:text('owner').notNull(),id:text('id').notNull(),jobId:text('job_id').notNull(),action:text('action').notNull(),payload:text('payload').notNull(),actorId:text('actor_id').notNull(),actorName:text('actor_name').notNull(),createdAt:text('created_at').notNull(),summary:text('summary').notNull()},t=>[primaryKey({columns:[t.owner,t.id]}),index('erp_events_job').on(t.owner,t.jobId,t.createdAt)]);

export const quotePriceEvents=sqliteTable('crm_quote_price_events',{id:text('id').primaryKey(),owner:text('owner').notNull(),quoteId:text('quote_id').notNull(),data:text('data').notNull(),createdAt:text('created_at').notNull()},t=>[index('crm_price_history').on(t.owner,t.quoteId,t.createdAt)]);

export const workspaceActivity=sqliteTable('workspace_activity',{id:text('id').primaryKey(),owner:text('owner').notNull(),actorId:text('actor_id').notNull(),actorName:text('actor_name').notNull(),module:text('module').notNull(),action:text('action').notNull(),label:text('label').notNull(),targetId:text('target_id'),targetLabel:text('target_label').notNull().default(''),status:text('status').notNull(),routine:integer('routine').notNull().default(0),startedAt:text('started_at').notNull(),finishedAt:text('finished_at'),errorCode:integer('error_code')},t=>[index('workspace_activity_owner_time').on(t.owner,t.startedAt,t.id),index('workspace_activity_actor_time').on(t.owner,t.actorId,t.startedAt)]);

export const recordRecycle=sqliteTable('record_recycle',{purgedAt:text('purged_at'),owner:text('owner').notNull(),kind:text('kind').notNull(),id:text('id').notNull(),label:text('label').notNull(),deletedAt:text('deleted_at').notNull(),expiresAt:text('expires_at').notNull(),actor:text('actor').notNull()},t=>[primaryKey({columns:[t.owner,t.kind,t.id]})]);
export const recycleSettings=sqliteTable('recycle_settings',{owner:text('owner').primaryKey(),days:integer('days').notNull()});

export const shipments=sqliteTable('erp_shipments',{owner:text('owner').notNull(),id:text('id').notNull(),quoteId:text('quote_id').notNull(),data:text('data').notNull(),createdAt:text('created_at').notNull()},t=>[primaryKey({columns:[t.owner,t.id]}),index('erp_shipments_quote').on(t.owner,t.quoteId,t.createdAt)]);
export const shipmentLines=sqliteTable('erp_shipment_lines',{owner:text('owner').notNull(),shipmentId:text('shipment_id').notNull(),jobId:text('job_id').notNull(),jobRevision:integer('job_revision').notNull().default(0),quoteId:text('quote_id').notNull(),lineId:text('line_id').notNull(),quantity:integer('quantity').notNull()},t=>[primaryKey({columns:[t.owner,t.shipmentId,t.jobId]}),index('erp_shipment_stock').on(t.owner,t.jobId),index('erp_shipment_order').on(t.owner,t.quoteId,t.lineId)]);
export const engineeringRecords=sqliteTable('engineering_records',{owner:text('owner').notNull(),id:text('id').notNull(),kind:text('kind').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),updatedAt:text('updated_at').notNull()},t=>[primaryKey({columns:[t.owner,t.id]}),index('engineering_kind').on(t.owner,t.kind)]);

export const workshopAuthPolicy=sqliteTable('workshop_auth_policy',{owner:text('owner').primaryKey(),loginRequired:integer('login_required').notNull().default(0),policyVersion:integer('policy_version').notNull().default(1),updatedAt:integer('updated_at').notNull()});

export const workshopOrientation=sqliteTable('workshop_orientation',{
 owner:text('owner').notNull(),
 memberId:text('member_id').notNull(),
 revision:integer('revision').notNull(),
 data:text('data').notNull(),
},t=>[primaryKey({columns:[t.owner,t.memberId]})]);

export const erpCapacitySlots=sqliteTable('erp_capacity_slots',{
 owner:text('owner').notNull(),
 id:text('id').notNull(),
 jobId:text('job_id').notNull(),
 operationId:text('operation_id').notNull(),
 machine:text('machine').notNull(),
 machineKey:text('machine_key').notNull(),
 startAt:integer('start_at').notNull(),
 endAt:integer('end_at').notNull(),
 invalidated:integer('invalidated').notNull().default(0),
 revision:integer('revision').notNull(),
},t=>[primaryKey({columns:[t.owner,t.id]}),uniqueIndex('erp_capacity_job_operation').on(t.owner,t.jobId,t.operationId),index('erp_capacity_machine_time').on(t.owner,t.machineKey,t.startAt,t.endAt)]);

export const reversalRequests=sqliteTable('reversal_requests',{
 owner:text('owner').notNull(),id:text('id').notNull(),kind:text('kind').notNull(),target:text('target').notNull(),item:text('item').notNull(),
 revision:integer('revision').notNull(),label:text('label').notNull(),reason:text('reason').notNull(),requester:text('requester').notNull(),
 requesterName:text('requester_name').notNull(),requesterSubject:text('requester_subject'),requestedAt:text('requested_at').notNull(),
 status:text('status').notNull().default('pending'),reviewer:text('reviewer'),reviewerName:text('reviewer_name'),reviewedAt:text('reviewed_at'),
 reviewNote:text('review_note'),priorData:text('prior_data')
},t=>[primaryKey({columns:[t.owner,t.id]}),index('reversal_history').on(t.owner,t.requestedAt),uniqueIndex('reversal_open').on(t.owner,t.kind,t.target,t.item).where(sql`status='pending'`)]);

export const dailyExchangeCache=sqliteTable('daily_exchange_cache',{day:text('day').primaryKey(),payload:text('payload')});
