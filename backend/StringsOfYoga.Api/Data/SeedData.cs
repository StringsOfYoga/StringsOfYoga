using MongoDB.Bson;
using MongoDB.Driver;
using StringsOfYoga.Api.Models;

namespace StringsOfYoga.Api.Data;

public static class SeedData
{
    public static async Task SeedAsync(MongoDbContext db)
    {
        await SeedWorkshops(db);
        await SeedResources(db);
        await MigrateLegacyGalleryToResources(db);
        await SeedMedia(db);
        await SeedCollections(db);
        await SeedSiteContent(db);
        await SeedCourses(db);
    }

    /// <summary>
    /// Removes the old hardcoded gallery seed records that have now been moved
    /// into the Resources collection, so /resources and home don't show the same
    /// item twice. Only touches documents matching the known legacy seed URLs.
    /// </summary>
    private static async Task MigrateLegacyGalleryToResources(MongoDbContext db)
    {
        var legacyUrls = new[]
        {
            "/assets/audio/yoga-nidra.mp3",
            "https://www.youtube.com/watch?v=VFJwKU-o5dE",
            "https://www.youtube.com/watch?v=inpok4MKVLM",
            "/assets/STRINGS OF YOGA planning-.pdf",
            "download1.jpg"
        };
        var filter = Builders<GalleryMedia>.Filter.In(m => m.Url, legacyUrls);
        await db.Media.DeleteManyAsync(filter);
    }

    private static async Task SeedWorkshops(MongoDbContext db)
    {
        var count = await db.Workshops.CountDocumentsAsync(_ => true);
        if (count > 0) return;

        var workshops = new List<Workshop>
        {
            new()
            {
                Id = ObjectId.GenerateNewId().ToString(),
                Title = "Women's Well-Being Workshop",
                Description = "A monthly face-to-face workshop supporting women's physical, mental, and emotional wellbeing. Topics may include hormonal balance, menopause support, bone health and strength, breathwork, Yoga Nidra, mindfulness, and self-care practices.",
                Date = "2026-10-10",
                Time = "10:00 AM",
                Location = "Face-to-face · Studio",
                CoverImage = "download4.jpg",
                CtaText = "Reserve Spot",
                Featured = true,
                CreatedAt = DateTime.UtcNow
            },
            new()
            {
                Id = ObjectId.GenerateNewId().ToString(),
                Title = "Pregnancy Yoga Workshop",
                Description = "A gentle and supportive practice designed to help women navigate pregnancy through movement, breath awareness, relaxation, and preparation for birth. Suitable from 12 weeks of pregnancy onwards—please consult your healthcare professional.",
                Date = "2026-10-17",
                Time = "11:00 AM",
                Location = "Face-to-face · Studio",
                CoverImage = "download5.jpg",
                CtaText = "Reserve Spot",
                Featured = true,
                CreatedAt = DateTime.UtcNow
            }
        };

        await db.Workshops.InsertManyAsync(workshops);
    }

    /// <summary>
    /// Seeds the resource library (the single source of truth for home + the
    /// /resources page). Videos use hosted YouTube links; images/audio/PDFs are
    /// static assets that get re-uploaded to Cloudinary once credentials are set.
    /// </summary>
    private static async Task SeedResources(MongoDbContext db)
    {
        var count = await db.Resources.CountDocumentsAsync(_ => true);
        if (count > 0) return;

        var now = DateTime.UtcNow;
        var t = new[] { now, now, now, now, now, now };
        var resources = new List<Resource>
        {
            new()
            {
                Title = "Guided Yoga Nidra",
                Description = "A 25-minute guided Yoga Nidra practice for deep rest.",
                Type = "audio",
                MediaUrl = "/assets/audio/yoga-nidra.mp3",
                ThumbnailUrl = "download4.jpg",
                Tags = new List<string> { "yoga nidra", "audio", "sleep" },
                Featured = true,
                CreatedAt = t[0],
                UpdatedAt = t[0]
            },
            new()
            {
                Title = "Guided Yoga Nidra for Sleep",
                Description = "A guided Yoga Nidra practice to help you drift into deep, restful sleep.",
                Type = "youtube",
                MediaUrl = "https://www.youtube.com/watch?v=VFJwKU-o5dE",
                ThumbnailUrl = "download2.jpg",
                Tags = new List<string> { "yoga nidra", "video", "sleep" },
                Featured = true,
                CreatedAt = t[1],
                UpdatedAt = t[1]
            },
            new()
            {
                Title = "30-Minute Yoga Nidra",
                Description = "A 30-minute Yoga Nidra session for restoration and nervous system regulation.",
                Type = "youtube",
                MediaUrl = "https://www.youtube.com/watch?v=inpok4MKVLM",
                ThumbnailUrl = "download3.jpg",
                Tags = new List<string> { "yoga nidra", "video" },
                Featured = true,
                CreatedAt = t[2],
                UpdatedAt = t[2]
            },
            new()
            {
                Title = "Morning Breath Awareness",
                Description = "A gentle breathing practice to begin the day with awareness and calm.",
                Type = "audio",
                MediaUrl = "/assets/audio/yoga-nidra.mp3",
                ThumbnailUrl = "download1.jpg",
                Tags = new List<string> { "breathwork", "audio", "morning" },
                Featured = false,
                CreatedAt = t[3],
                UpdatedAt = t[3]
            },
            new()
            {
                Title = "Grounding & Self-Care Guide",
                Description = "Practical self-care exercises for everyday wellbeing.",
                Type = "pdf",
                MediaUrl = "/assets/STRINGS OF YOGA planning-.pdf",
                ThumbnailUrl = "download5.jpg",
                Tags = new List<string> { "self-care", "guide", "pdf" },
                Featured = false,
                CreatedAt = t[4],
                UpdatedAt = t[4]
            },
            new()
            {
                Title = "Yoga Nidra — Deep Rest",
                Description = "A calming image for meditation and rest focused practice.",
                Type = "image",
                MediaUrl = "download1.jpg",
                ThumbnailUrl = "download1.jpg",
                Tags = new List<string> { "meditation", "image" },
                Featured = true,
                CreatedAt = t[5],
                UpdatedAt = t[5]
            }
        };

        await db.Resources.InsertManyAsync(resources);
    }

    private static async Task SeedMedia(MongoDbContext db)
    {
        var count = await db.Media.CountDocumentsAsync(_ => true);
        if (count > 0) return;
        // Static media lives in the Resources collection (see SeedResources).
        // Media stays empty so the site has a single resource library source.
    }

    private static async Task SeedCollections(MongoDbContext db)
    {
        var count = await db.Collections.CountDocumentsAsync(_ => true);
        if (count > 0) return;

        var collections = new List<GalleryCollection>
        {
            new() { Id = ObjectId.GenerateNewId().ToString(), Name = "Guided Yoga Nidra", Description = "Guided Yoga Nidra recordings to support deep rest and nervous system regulation.", IsFeatured = true, Image = "download4.jpg" },
            new() { Id = ObjectId.GenerateNewId().ToString(), Name = "Breathing Practices", Description = "Gentle breathing practices to build awareness, reduce stress, and regulate the nervous system.", IsFeatured = true, Image = "download2.jpg" },
            new() { Id = ObjectId.GenerateNewId().ToString(), Name = "Wellbeing Articles", Description = "Thoughtful reads on awareness, rest, and the everyday practice of yoga for wellbeing.", IsFeatured = true, Image = "download3.jpg" },
            new() { Id = ObjectId.GenerateNewId().ToString(), Name = "Meditation Resources", Description = "Guided meditations and practices for concentration, relaxation, and personal transformation.", IsFeatured = true, Image = "download1.jpg" },
            new() { Id = ObjectId.GenerateNewId().ToString(), Name = "Self-Care Guides", Description = "Practical self-care resources to support health, balance, and inner wellbeing.", IsFeatured = true, Image = "download5.jpg" }
        };

        await db.Collections.InsertManyAsync(collections);
    }

    private static async Task SeedSiteContent(MongoDbContext db)
    {
        var count = await db.SiteContent.CountDocumentsAsync(_ => true);
        if (count > 0) return;

        var content = SiteContentDefaults.Create();
        await db.SiteContent.InsertOneAsync(content);
    }

    private static async Task SeedCourses(MongoDbContext db)
    {
        var count = await db.Courses.CountDocumentsAsync(_ => true);
        if (count > 0) return;

        var courses = new List<Course>
        {
            new()
            {
                Id = ObjectId.GenerateNewId().ToString(),
                Title = "Yoga Nidra Teacher Training",
                Description = "A comprehensive training designed for yoga teachers, therapists, wellbeing practitioners, and anyone wishing to deepen their understanding of Yoga Nidra. Explore the philosophy of Yoga Nidra, the science of relaxation, guided practice techniques, creating and leading sessions, nervous system regulation, and practical teaching skills.",
                Duration = "40 Hours",
                Level = "All levels",
                Format = "Accredited by YogaPros (formerly Yoga Alliance Professional UK)",
                Image = "download1.jpg",
                Slug = "yoga-nidra-teacher-training",
                Featured = true,
                CreatedAt = DateTime.UtcNow
            },
            new()
            {
                Id = ObjectId.GenerateNewId().ToString(),
                Title = "Meditation & Mantra Training",
                Description = "Discover the power of meditation and mantra as tools for awareness, concentration, relaxation, and personal transformation. Suitable for teachers and practitioners wishing to deepen their knowledge and practice.",
                Duration = "28 Hours",
                Level = "All levels",
                Format = "For deeper awareness, relaxation and personal growth",
                Image = "download2.jpg",
                Slug = "meditation-mantra-training",
                CreatedAt = DateTime.UtcNow
            },
            new()
            {
                Id = ObjectId.GenerateNewId().ToString(),
                Title = "Soul Sundays (Online)",
                Description = "A weekly online yoga and wellbeing class designed to help you begin the week feeling calmer, stronger, and more connected. Includes gentle yoga movement, mobility and stretching, breath awareness, mindfulness, and relaxation. Suitable for all levels.",
                Duration = "Weekly",
                Level = "All levels",
                Format = "Online · Weekly class",
                Image = "download3.jpg",
                Slug = "soul-sundays",
                CreatedAt = DateTime.UtcNow
            }
        };

        await db.Courses.InsertManyAsync(courses);
    }
}