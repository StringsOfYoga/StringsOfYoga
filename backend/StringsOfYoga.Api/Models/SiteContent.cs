using MongoDB.Bson.Serialization.Attributes;

namespace StringsOfYoga.Api.Models;

[BsonIgnoreExtraElements]
public class SiteContent
{
    [BsonId]
    public string Id { get; set; } = "site";

    public SiteBrandContent Brand { get; set; } = new();
    public HeroContent Hero { get; set; } = new();
    public PhilosophyContent Philosophy { get; set; } = new();
    public AboutContent About { get; set; } = new();
    public FeaturedContent Featured { get; set; } = new();
    public List<TestimonialContent> Testimonials { get; set; } = new();
    public NewsletterContent Newsletter { get; set; } = new();
    public FooterContent Footer { get; set; } = new();
    public ContactContent ContactSection { get; set; } = new();
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class SiteBrandContent
{
    public string Name { get; set; } = "Strings of Yoga";
    public string Slogan { get; set; } = "Move • Breathe • Restore • Thrive";
    public string Mission { get; set; } =
        "To make yoga accessible to everyone through practical tools that support physical health, mental wellbeing, resilience, relaxation, and personal growth.";
    public string Vision { get; set; } =
        "To create a welcoming and supportive space where people can reconnect with themselves and discover practices that nurture health, balance, and inner wellbeing.";
    public string Email { get; set; } = "info.stringsofyoga@gmail.com";
    public string Phone { get; set; } = string.Empty;
}

public class HeroContent
{
    public string Title { get; set; } = "Welcome to Strings of Yoga";
    public string Subtitle { get; set; } =
        "At Strings of Yoga, we believe yoga is more than physical movement. It is a journey of awareness, wellbeing and coming home to yourself. Our mission is to make yoga accessible to everyone through practical tools that support physical health, mental wellbeing, resilience, relaxation, and personal growth.";
    public string VideoUrl { get; set; } = "/assets/video/founder-intro.mp4";
    public string PosterImage { get; set; } = "download1.jpg";
    public CtaContent PrimaryCta { get; set; } = new() { Label = "Begin Practice", Route = "/resources" };
    public CtaContent SecondaryCta { get; set; } = new() { Label = "Meet Renu", Route = "/about" };
}

public class CtaContent
{
    public string Label { get; set; } = string.Empty;
    public string Route { get; set; } = "/contact";
}

public class PhilosophyContent
{
    public string Label { get; set; } = "Our Philosophy";
    public string Quote { get; set; } =
        "Yoga is not just what happens on the mat. It is something we live.";
    public string Text { get; set; } =
        "Whether you are looking to build strength, reduce stress, improve flexibility, support your mental health, prepare for pregnancy, or simply reconnect with yourself, there is a place for you here. Move · Breathe · Restore · Thrive.";
}

public class AboutContent
{
    public string Headline { get; set; } = "Meet Renu — a journey of coming home to yourself.";
    public string Story { get; set; } =
        "For Renu, yoga is a sanctuary and ultimately a journey of coming home to yourself. Born and raised in India, Renu has been teaching yoga in the UK since 2009. Her early inspiration came from her primary school principal, who continued practising yoga well into his eighties, demonstrating the lifelong benefits of movement, discipline, and self-care. She draws inspiration from her family, particularly her father, a civil servant with a deep interest in homeopathy, natural healing, and holistic wellbeing, as well as her sister, a highly respected Ayurvedic doctor, and her brother-in-law, a renowned physician. Alongside her yoga journey, Renu has worked in the corporate sector for many years, giving her a deep understanding of the pressures and challenges of modern life. This unique combination of corporate experience and yogic wisdom allows her to offer practical tools that support both personal and professional wellbeing.";
    public string Philosophy { get; set; } =
        "Renu holds a master's degree in yoga therapy and specialises in Prenatal Yoga. She has trained with respected teachers in the UK and continues to deepen her knowledge through ongoing study and practice. She has a special interest in the mystical dimensions of yoga, including Yoga Nidra, Meditation, Mantra, yogic philosophy, and the lives and teachings of great yogic masters and mystics. A lifelong student of yoga, Renu believes yoga is far more than physical exercise — it is a practical system for cultivating physical health, mental wellbeing, resilience, self-awareness, and a deeper connection with life.";
    public string Image { get; set; } = "/assets/images/footer-bg.png";
}

public class FeaturedContent
{
    public string Label { get; set; } = "Training";
    public string Title { get; set; } = "Yoga Nidra Teacher Training";
    public string Author { get; set; } = "By Strings of Yoga";
    public string Description { get; set; } =
        "A comprehensive training designed for yoga teachers, therapists, wellbeing practitioners, and anyone wishing to deepen their understanding of Yoga Nidra. Explore its philosophy, the science of relaxation, guided practice techniques, nervous system regulation, and practical teaching skills.";
    public string Price { get; set; } = "40 Hours · Accredited by YogaPros";
    public string Image { get; set; } = "download5.jpg";
    public string CtaLabel { get; set; } = "Enquire Now";
    public string CtaRoute { get; set; } = "/contact";
}

public class TestimonialContent
{
    public string Name { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string Quote { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
}

public class NewsletterContent
{
    public string Title { get; set; } = "Stay in Balance";
    public string Description { get; set; } =
        "Join our circle for monthly rituals, book excerpts, and early access to retreats.";
    public string ButtonLabel { get; set; } = "Subscribe";
}

public class FooterContent
{
    public string Blurb { get; set; } =
        "Cultivating presence through the intersection of ancient practice and modern life.";
    public string Copyright { get; set; } =
        "Strings of Yoga. Move · Breathe · Restore · Thrive.";
    public List<FooterColumnContent> Columns { get; set; } = new();
}

public class FooterColumnContent
{
    public string Title { get; set; } = string.Empty;
    public List<FooterLinkContent> Links { get; set; } = new();
}

public class FooterLinkContent
{
    public string Label { get; set; } = string.Empty;
    public string Route { get; set; } = "/";
    public bool IsAuth { get; set; }
}

public class ContactContent
{
    public string Eyebrow { get; set; } = "We're here";
    public string Subtitle { get; set; } =
        "Share what you need — booking, questions, or simply hello. We'll respond with warmth and clarity.";
    public string Heading { get; set; } = "Connect";
}

public static class SiteContentDefaults
{
    public static SiteContent Create()
    {
        return new SiteContent
        {
            Footer = new FooterContent
            {
                Columns =
                {
                    new FooterColumnContent
                    {
                        Title = "Explore",
                        Links =
                        {
                            new FooterLinkContent { Label = "Wellness Blog", Route = "/about" },
                            new FooterLinkContent { Label = "Studio Locations", Route = "/courses" },
                            new FooterLinkContent { Label = "Practices", Route = "/resources" }
                        }
                    },
                    new FooterColumnContent
                    {
                        Title = "Support",
                        Links =
                        {
                            new FooterLinkContent { Label = "Privacy Policy", Route = "/privacy" },
                            new FooterLinkContent { Label = "Terms of Service", Route = "/contact" },
                            new FooterLinkContent { Label = "Contact Us", Route = "/contact" },
                            new FooterLinkContent { Label = "Member Login", Route = "/admin/login", IsAuth = true }
                        }
                    }
                }
            },
            Testimonials =
            {
                new TestimonialContent
                {
                    Name = "Elena Kostis",
                    Role = "Advanced Student",
                    Quote = "Finding Strings of Yoga was like finding a piece of myself I hadn't yet met. The depth of instruction and the architectural beauty of the space — both digital and physical — is unparalleled.",
                    Image = "download3.jpg"
                }
            }
        };
    }
}