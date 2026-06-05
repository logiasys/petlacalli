import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const ownerEmail = (
  process.env.UAT_OWNER_EMAIL || "uat@petlacalli.local"
).toLowerCase();

const fixtures = [
  {
    url: "https://example.com/product-readiness",
    title: "Checklist de producción",
    resourceType: "article",
    tags: ["uat", "release"],
  },
  {
    url: "https://github.com/mictlanlabs/petlacalli",
    title: "Repositorio Petlacalli",
    resourceType: "repo",
    tags: ["code", "release"],
    isFavorite: true,
  },
  {
    url: "https://example.com/offline-capture",
    title: "Captura offline de validación",
    resourceType: "link",
    tags: ["offline", "sync"],
    readLater: true,
  },
];

async function main() {
  const user = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {},
    create: { email: ownerEmail, name: "UAT Owner" },
  });

  const collection = await prisma.collection.upsert({
    where: { id: `uat-${user.id}` },
    update: { name: "UAT Release Candidate", userId: user.id },
    create: {
      id: `uat-${user.id}`,
      name: "UAT Release Candidate",
      description:
        "Dataset controlado para bug bash, smoke y validación de rollback.",
      color: "#7c3aed",
      userId: user.id,
    },
  });

  const space = await prisma.space.upsert({
    where: { id: `uat-space-${user.id}` },
    update: { name: "UAT Canvas", userId: user.id },
    create: {
      id: `uat-space-${user.id}`,
      name: "UAT Canvas",
      description:
        "Canvas de pruebas para mover, etiquetar y capturar recursos.",
      color: "#06b6d4",
      userId: user.id,
    },
  });

  const createdResources = [];
  for (const [index, fixture] of fixtures.entries()) {
    const resource = await prisma.resource.upsert({
      where: { id: `uat-resource-${index}-${user.id}` },
      update: {
        title: fixture.title,
        collectionId: collection.id,
        userId: user.id,
        resourceType: fixture.resourceType,
        readLater: Boolean(fixture.readLater),
        isFavorite: Boolean(fixture.isFavorite),
      },
      create: {
        id: `uat-resource-${index}-${user.id}`,
        url: fixture.url,
        title: fixture.title,
        collectionId: collection.id,
        userId: user.id,
        resourceType: fixture.resourceType,
        readLater: Boolean(fixture.readLater),
        isFavorite: Boolean(fixture.isFavorite),
        description: "Fixture estable de UAT para release candidate.",
      },
    });
    createdResources.push(resource);

    await prisma.spaceItem.upsert({
      where: {
        spaceId_bookmarkId: { spaceId: space.id, bookmarkId: resource.id },
      },
      update: { x: index * 180, y: index * 90 },
      create: {
        spaceId: space.id,
        bookmarkId: resource.id,
        kind: "bookmark",
        x: index * 180,
        y: index * 90,
      },
    });

    for (const tagName of fixture.tags) {
      const tag = await prisma.tag.upsert({
        where: { userId_name: { userId: user.id, name: tagName } },
        update: {},
        create: { name: tagName, userId: user.id },
      });
      await prisma.resourceTag.upsert({
        where: { bookmarkId_tagId: { bookmarkId: resource.id, tagId: tag.id } },
        update: {},
        create: { bookmarkId: resource.id, tagId: tag.id },
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        user: ownerEmail,
        collectionId: collection.id,
        spaceId: space.id,
        resources: createdResources.length,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
