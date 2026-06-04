'use client';

import {
  addRxPlugin,
  createRxDatabase,
  type RxCollection,
  type RxDatabase,
  type RxJsonSchema,
} from 'rxdb';
import { RxDBQueryBuilderPlugin } from 'rxdb/plugins/query-builder';
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';
import type { Collection, Resource, Space, SpaceItem, Tag } from '@/types';

type SyncState = 'synced' | 'pending' | 'error';

export interface LocalResourceDocument {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  notes: string | null;
  favicon: string | null;
  image: string | null;
  siteName: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  isRead: boolean;
  readLater: boolean;
  resourceType: string | null;
  httpStatus: number | null;
  lastChecked: string | null;
  collectionId: string | null;
  tagIds: string[];
  createdAt: string;
  updatedAt: string;
  syncState: SyncState;
}

export interface LocalCollectionDocument {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  parentId: string | null;
  isPublic: boolean;
  isFavorite: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  syncState: SyncState;
}

export interface LocalTagDocument {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  syncState: SyncState;
}

export interface LocalSpaceDocument {
  id: string;
  name: string;
  description: string | null;
  graph: string | null;
  color: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  syncState: SyncState;
}

export interface LocalSpaceItemDocument {
  id: string;
  spaceId: string;
  bookmarkId: string | null;
  kind: string;
  content: string | null;
  color: string | null;
  x: number;
  y: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  updatedAt: string;
  syncState: SyncState;
}

export interface LocalSyncQueueDocument {
  id: string;
  entityType: string;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  deviceId: string;
  version: number;
  payload: string | null;
  createdAt: string;
  updatedAt: string;
  status: 'pending' | 'processing' | 'failed';
  attempts: number;
  error: string | null;
}

export interface LegacySyncEvent {
  kind: 'resource' | 'collection' | 'space' | 'space-item';
  id: string;
}

type PetlacalliCollections = {
  resources: RxCollection<LocalResourceDocument>;
  collections: RxCollection<LocalCollectionDocument>;
  tags: RxCollection<LocalTagDocument>;
  spaces: RxCollection<LocalSpaceDocument>;
  spaceItems: RxCollection<LocalSpaceItemDocument>;
  syncQueue: RxCollection<LocalSyncQueueDocument>;
};

const resourceSchema: RxJsonSchema<LocalResourceDocument> = {
  title: 'petlacalli local resource',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    url: { type: 'string' },
    title: { type: ['string', 'null'] },
    description: { type: ['string', 'null'] },
    notes: { type: ['string', 'null'] },
    favicon: { type: ['string', 'null'] },
    image: { type: ['string', 'null'] },
    siteName: { type: ['string', 'null'] },
    isFavorite: { type: 'boolean' },
    isArchived: { type: 'boolean' },
    isRead: { type: 'boolean' },
    readLater: { type: 'boolean' },
    resourceType: { type: ['string', 'null'] },
    httpStatus: { type: ['number', 'null'] },
    lastChecked: { type: ['string', 'null'] },
    collectionId: { type: ['string', 'null'] },
    tagIds: {
      type: 'array',
      items: { type: 'string' },
      uniqueItems: true,
    },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    syncState: { type: 'string', enum: ['synced', 'pending', 'error'] },
  },
  required: [
    'id',
    'url',
    'isFavorite',
    'isArchived',
    'isRead',
    'readLater',
    'tagIds',
    'createdAt',
    'updatedAt',
    'syncState',
  ],
  indexes: ['url', 'collectionId', 'resourceType', 'updatedAt', 'syncState'],
};

const collectionSchema: RxJsonSchema<LocalCollectionDocument> = {
  title: 'petlacalli local collection',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    name: { type: 'string' },
    description: { type: ['string', 'null'] },
    icon: { type: ['string', 'null'] },
    color: { type: ['string', 'null'] },
    parentId: { type: ['string', 'null'] },
    isPublic: { type: 'boolean' },
    isFavorite: { type: 'boolean' },
    sortOrder: { type: 'number' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    syncState: { type: 'string', enum: ['synced', 'pending', 'error'] },
  },
  required: ['id', 'name', 'isPublic', 'isFavorite', 'sortOrder', 'createdAt', 'updatedAt', 'syncState'],
  indexes: ['parentId', 'sortOrder', 'updatedAt', 'syncState'],
};

const tagSchema: RxJsonSchema<LocalTagDocument> = {
  title: 'petlacalli local tag',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    name: { type: 'string' },
    color: { type: ['string', 'null'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    syncState: { type: 'string', enum: ['synced', 'pending', 'error'] },
  },
  required: ['id', 'name', 'createdAt', 'updatedAt', 'syncState'],
  indexes: ['name', 'updatedAt', 'syncState'],
};

const spaceSchema: RxJsonSchema<LocalSpaceDocument> = {
  title: 'petlacalli local space',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    name: { type: 'string' },
    description: { type: ['string', 'null'] },
    graph: { type: ['string', 'null'] },
    color: { type: ['string', 'null'] },
    sortOrder: { type: 'number' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    syncState: { type: 'string', enum: ['synced', 'pending', 'error'] },
  },
  required: ['id', 'name', 'sortOrder', 'createdAt', 'updatedAt', 'syncState'],
  indexes: ['sortOrder', 'updatedAt', 'syncState'],
};

const spaceItemSchema: RxJsonSchema<LocalSpaceItemDocument> = {
  title: 'petlacalli local space item',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    spaceId: { type: 'string' },
    bookmarkId: { type: ['string', 'null'] },
    kind: { type: 'string' },
    content: { type: ['string', 'null'] },
    color: { type: ['string', 'null'] },
    x: { type: 'number' },
    y: { type: 'number' },
    width: { type: ['number', 'null'] },
    height: { type: ['number', 'null'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    syncState: { type: 'string', enum: ['synced', 'pending', 'error'] },
  },
  required: ['id', 'spaceId', 'kind', 'x', 'y', 'createdAt', 'updatedAt', 'syncState'],
  indexes: ['spaceId', 'bookmarkId', 'updatedAt', 'syncState'],
};

const syncQueueSchema: RxJsonSchema<LocalSyncQueueDocument> = {
  title: 'petlacalli sync queue',
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 100 },
    entityType: { type: 'string' },
    entityId: { type: 'string' },
    operation: { type: 'string', enum: ['create', 'update', 'delete'] },
    deviceId: { type: 'string' },
    version: { type: 'number', minimum: 1 },
    payload: { type: ['string', 'null'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    status: { type: 'string', enum: ['pending', 'processing', 'failed'] },
    attempts: { type: 'number' },
    error: { type: ['string', 'null'] },
  },
  required: [
    'id',
    'entityType',
    'entityId',
    'operation',
    'deviceId',
    'version',
    'createdAt',
    'updatedAt',
    'status',
    'attempts',
  ],
  indexes: ['entityType', 'entityId', 'status', 'version', 'updatedAt'],
};

let localDatabasePromise: Promise<RxDatabase<PetlacalliCollections>> | null = null;

async function createLocalDatabase() {
  addRxPlugin(RxDBQueryBuilderPlugin);

  const database = await createRxDatabase<PetlacalliCollections>({
    name: 'petlacalli_local_first',
    storage: getRxStorageDexie(),
    multiInstance: true,
    ignoreDuplicate: true,
  });

  await database.addCollections({
    resources: { schema: resourceSchema },
    collections: { schema: collectionSchema },
    tags: { schema: tagSchema },
    spaces: { schema: spaceSchema },
    spaceItems: { schema: spaceItemSchema },
    syncQueue: { schema: syncQueueSchema },
  });

  return database;
}

export function getLocalDatabase() {
  if (!localDatabasePromise) {
    localDatabasePromise = createLocalDatabase();
  }

  return localDatabasePromise;
}

function toIsoString(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapResource(resource: Resource): LocalResourceDocument {
  return {
    id: resource.id,
    url: resource.url,
    title: resource.title,
    description: resource.description,
    notes: resource.notes,
    favicon: resource.favicon,
    image: resource.image,
    siteName: resource.siteName,
    isFavorite: resource.isFavorite,
    isArchived: resource.isArchived,
    isRead: resource.isRead,
    readLater: resource.readLater,
    resourceType: resource.resourceType,
    httpStatus: resource.httpStatus,
    lastChecked: toIsoString(resource.lastChecked),
    collectionId: resource.collectionId,
    tagIds: resource.tags.map((tag) => tag.id),
    createdAt: toIsoString(resource.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(resource.updatedAt) || new Date().toISOString(),
    syncState: 'synced',
  };
}

function mapCollection(collection: Collection): LocalCollectionDocument {
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description,
    icon: collection.icon,
    color: collection.color,
    parentId: collection.parentId,
    isPublic: collection.isPublic,
    isFavorite: collection.isFavorite,
    sortOrder: collection.sortOrder,
    createdAt: toIsoString(collection.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(collection.updatedAt) || new Date().toISOString(),
    syncState: 'synced',
  };
}

function mapTag(tag: Tag): LocalTagDocument {
  return {
    id: tag.id,
    name: tag.name,
    color: tag.color,
    createdAt: toIsoString(tag.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(tag.updatedAt) || new Date().toISOString(),
    syncState: 'synced',
  };
}

function mapSpace(space: Space): LocalSpaceDocument {
  return {
    id: space.id,
    name: space.name,
    description: space.description,
    graph: space.graph,
    color: space.color,
    sortOrder: space.sortOrder,
    createdAt: toIsoString(space.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(space.updatedAt) || new Date().toISOString(),
    syncState: 'synced',
  };
}

function mapSpaceItem(item: SpaceItem): LocalSpaceItemDocument {
  return {
    id: item.id,
    spaceId: item.spaceId,
    bookmarkId: item.bookmarkId,
    kind: item.kind,
    content: item.content,
    color: item.color,
    x: item.x,
    y: item.y,
    width: item.width,
    height: item.height,
    createdAt: toIsoString(item.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(item.updatedAt) || new Date().toISOString(),
    syncState: 'synced',
  };
}

async function bulkUpsert<T extends { id: string }>(
  collection: RxCollection<T>,
  documents: T[]
) {
  if (documents.length === 0) return;
  await collection.bulkUpsert(documents);
}

export async function seedLocalSnapshot(snapshot: {
  resources?: Resource[];
  collections?: Collection[];
  tags?: Tag[];
  spaces?: Space[];
}) {
  const database = await getLocalDatabase();

  await Promise.all([
    bulkUpsert(database.resources, (snapshot.resources || []).map(mapResource)),
    bulkUpsert(database.collections, (snapshot.collections || []).map(mapCollection)),
    bulkUpsert(database.tags, (snapshot.tags || []).map(mapTag)),
    bulkUpsert(database.spaces, (snapshot.spaces || []).map(mapSpace)),
  ]);
}

export async function seedLocalSpaceItems(spaceItems: SpaceItem[]) {
  const database = await getLocalDatabase();
  await bulkUpsert(database.spaceItems, spaceItems.map(mapSpaceItem));
}

export async function enqueueSyncOperation(
  input: Omit<LocalSyncQueueDocument, 'createdAt' | 'updatedAt' | 'attempts' | 'status' | 'error'>
) {
  const database = await getLocalDatabase();
  const timestamp = new Date().toISOString();

  await database.syncQueue.upsert({
    id: input.id,
    entityType: input.entityType,
    entityId: input.entityId,
    operation: input.operation,
    deviceId: input.deviceId,
    version: input.version,
    payload: input.payload,
    createdAt: timestamp,
    updatedAt: timestamp,
    status: 'pending',
    attempts: 0,
    error: null,
  });
}

export async function listPendingSyncOperations(limit = 200) {
  const database = await getLocalDatabase();
  const docs = await database.syncQueue
    .find({
      selector: { status: 'pending' },
      sort: [{ createdAt: 'asc' }],
      limit,
    })
    .exec();

  return docs.map((doc) => doc.toJSON());
}


export async function listSyncQueueStats() {
  const database = await getLocalDatabase();
  const docs = await database.syncQueue.find().exec();
  return docs.reduce(
    (stats, doc) => {
      const status = doc.get('status');
      stats.total += 1;
      if (status === 'pending') stats.pending += 1;
      if (status === 'processing') stats.processing += 1;
      if (status === 'failed') stats.failed += 1;
      return stats;
    },
    { total: 0, pending: 0, processing: 0, failed: 0 }
  );
}

export async function resetFailedSyncOperationsForRetry(maxAttempts = 5) {
  const database = await getLocalDatabase();
  const docs = await database.syncQueue
    .find({
      selector: { status: 'failed' },
      sort: [{ updatedAt: 'asc' }],
      limit: 100,
    })
    .exec();

  await Promise.all(
    docs.map((doc) => {
      if (doc.get('attempts') >= maxAttempts) return Promise.resolve();
      return doc.patch({
        status: 'pending',
        updatedAt: new Date().toISOString(),
      });
    })
  );
}

export async function markSyncOperationFailed(id: string, error: string) {
  const database = await getLocalDatabase();
  const doc = await database.syncQueue.findOne(id).exec();
  if (!doc) return;

  await doc.patch({
    status: 'failed',
    error,
    attempts: doc.get('attempts') + 1,
    updatedAt: new Date().toISOString(),
  });
}

export async function markSyncOperationProcessing(id: string) {
  const database = await getLocalDatabase();
  const doc = await database.syncQueue.findOne(id).exec();
  if (!doc) return;

  await doc.patch({
    status: 'processing',
    updatedAt: new Date().toISOString(),
  });
}

export async function markSyncOperationDone(id: string) {
  const database = await getLocalDatabase();
  const doc = await database.syncQueue.findOne(id).exec();
  if (!doc) return;
  await doc.remove();
}

export async function migrateLegacySyncQueue(legacyQueue: LegacySyncEvent[]) {
  if (!legacyQueue.length) return;

  const now = new Date().toISOString();
  const database = await getLocalDatabase();

  await database.syncQueue.bulkUpsert(
    legacyQueue.map((event) => ({
      id: `legacy-${event.kind}-${event.id}`,
      entityType: event.kind,
      entityId: event.id,
      operation: 'update' as const,
      deviceId: 'legacy-device',
      version: 1,
      payload: null,
      createdAt: now,
      updatedAt: now,
      status: 'pending' as const,
      attempts: 0,
      error: null,
    }))
  );
}
