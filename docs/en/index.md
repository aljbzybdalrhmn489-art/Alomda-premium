# Alomda Premium theme guide

A custom theme for Salla stores, built Arabic-first with English support.

- **Theme type:** React theme for the Salla platform (Salla Twilight).
- **Guide last updated:** December 13, 2026.
- **Theme version:** set by Salla when the theme is published, and shown on the theme's page in the store dashboard.
- [النسخة العربية](../ar/index.md)

The theme's settings are labelled in Arabic in the Salla dashboard. This guide gives each label in English, with the Arabic label in quotes where it helps you find it.

## Contents

1. [About the theme](#about-the-theme)
2. [Features](#features)
3. [Preparing the store](#preparing-the-store)
4. [Installing and setting up](#installing-and-setting-up)
5. [Look, colours and fonts](#look-colours-and-fonts)
6. [Header](#header)
7. [Opening screen](#opening-screen)
8. [Footer and WhatsApp button](#footer-and-whatsapp-button)
9. [Mobile and responsive layout](#mobile-and-responsive-layout)
10. [Home page](#home-page)
11. [Categories page](#categories-page)
12. [Products and the product page](#products-and-the-product-page)
13. [Cart](#cart)
14. [Customer account and login](#customer-account-and-login)
15. [FAQ and troubleshooting](#faq-and-troubleshooting)
16. [Known limitations](#known-limitations)
17. [Support](#support)

## About the theme

Alomda Premium is a theme for Salla stores with two looks:

- **The Rukn Rawai Al Khaleej look** («ركن روائع الخليج»), the default: royal purple with gold accents, and the Cairo font.
- **The classic look:** follows the store colour and font chosen in the Salla dashboard.

The merchant arranges the home page sections in the theme's customization page in the Salla dashboard. All products, prices, categories, brands and articles are read directly from the store's data in Salla. The theme adds no products or demo data.

## Features

Every feature below exists in the theme's code:

- **Arabic first, with English:** the theme's translations are in `locales/ar.json` and `locales/en.json`, and the layout supports both directions (right-to-left and left-to-right).
- **Two selectable looks:** Rukn Rawai Al Khaleej and classic, for the header, the footer and the phone bottom bar.
- **27 home page sections** of the theme's own, plus the built-in Salla sections the theme enables. Details in [Home page](#home-page).
- **An optional opening screen:** shown once per visit, with an image the merchant uploads.
- **A floating WhatsApp button:** shown only with a valid number in international form.
- **A phone bottom bar** with five tabs.
- **A dedicated categories page** (`/categories`) with ads and product rows.
- **A customer account home page** (`/account/home`) summarizing orders, wallet and wishlist.
- **Barcode search with the camera** in the search section at the top of the home page. It can be turned off.
- **A "Discounts ending soon" section** that uses the discount end date recorded in Salla.
- **Respects the visitor's "reduce motion" setting:** automatic movement stops in the animated sections.

## Preparing the store

The theme only shows the store's real data. Prepare the following in the Salla dashboard before activating it:

| What you need | Where it appears in the theme |
| --- | --- |
| Store logo | Header and footer. Without one, the store name shows as a text logo automatically |
| Categories with images | Categories page, the "Shop by category" section, the phone bar |
| Products with clear images | Every product section and listing page |
| Brands with logos | The brands section and the brands page |
| Store menus (main and footer) | Main menu and footer links |
| WhatsApp number in international form | Floating WhatsApp button and footer |
| Official store details (phone, commercial registration) | Footer |
| End dates on discounts | The "Discounts ending soon" section |
| Product SKU or barcode codes | Barcode search |
| The "Delivery location" feature in Salla settings | The "Choose delivery location" strip |
| Blog articles | The blog section |

**Note:** a section that finds no data hides itself and shows no placeholder content. For example, the discounts section hides when no discount has an end date.

## Installing and setting up

1. In your Salla store dashboard open **المتجر وقنوات البيع ← تصميم المتجر** (Store and sales channels → Store design).
2. Install Alomda Premium once it is available to your store. How it becomes available depends on how it is published on Salla.
3. Open the theme's customization page and start with the general settings: header, look and footer.
4. Add and order the home page sections. See [Home page](#home-page).
5. If you want the opening screen, upload its image. It does not show without one.
6. Check the store on a phone and a computer, and in Arabic and English if the store is multilingual.

If you add no home page sections, the home page shows the store's newest products automatically.

## Look, colours and fonts

### Choosing the look

| Setting | Options | Default |
| --- | --- | --- |
| Header layout («تخطيط رأس الصفحة») | Lite, Default | Lite |
| Header look, lite layout («مظهر رأس الصفحة») | Rukn Rawai Al Khaleej, Classic | Rukn Rawai Al Khaleej |
| Footer look («مظهر الفوتر») | Rukn Rawai Al Khaleej, Classic | Rukn Rawai Al Khaleej |
| Phone bottom bar look («مظهر شريط التنقل السفلي في الجوال») | Rukn Rawai Al Khaleej, Classic (white) | Rukn Rawai Al Khaleej |

- The Rukn header look works with the **lite layout** only. Choosing the "Default" layout means the classic header.
- If the footer or bottom bar look was never saved, it follows the header look, so the store stays consistent.

### Colours and fonts

- **With the Rukn Rawai Al Khaleej look:** the theme applies its own identity to the whole page. The primary colour is royal purple `#3b1f4f` with gold `#c9a25a`, and the font is Cairo. These replace the primary colour and font chosen in the Salla dashboard.
- **With the classic look:** the primary colour and font chosen in the Salla dashboard apply to the store's elements and Salla's components. Some identity touches in the theme's own sections keep their fixed colours.
- The theme loads the Cairo, El Messiri and Cormorant Garamond fonts from Google Fonts.

## Header

| Setting | What it does |
| --- | --- |
| Header layout | Lite: logo centred and a menu button. Default: top bar (links, language, currency) and a horizontal menu |
| Show the store name as a text logo | Writes the brand name in the display font in place of the logo image |
| Text logo, Latin line and tagline | The text logo's lines. The store name is used if the text is left empty |
| Show the store logo above the text logo | Adds the logo image as a small mark |
| Main menu on one line with "More" | Links that don't fit move into a "More" menu |
| Show store info below the main bar | Name, description and social links (lite layout only) |
| Store info on the home page only | When off, it shows on every page |
| Sticky main menu | Best turned off if the menu is long |
| Dark top bar | Colour of the top bar |
| Show important page links | Such as the landing page, the blog and info pages |

## Opening screen

| Setting | What it does |
| --- | --- |
| Show the opening screen on first visit («عرض شاشة الافتتاح عند أول دخول») | On by default, but it only works once an image is uploaded |
| Opening screen image («صورة شاشة الافتتاح») | A high-quality portrait image is best, such as 1080×1920 |

What it actually does:

- Shows once per visit, for about two seconds, then moves on to the store automatically.
- Closes at the first touch, click, key press or scroll, and never blocks browsing.
- If the image can't load, it is skipped at once.
- Doesn't show inside the store's mobile app.
- Shows the whole image without cropping. On wide screens the sides are filled with a blurred copy of it.

## Footer and WhatsApp button

| Setting | What it does |
| --- | --- |
| Footer look | Rukn Rawai Al Khaleej or classic |
| Dark mode | For the classic footer |
| Important links (Rukn footer) | Up to 12 links. If left empty, the links of the footer menu («القائمة السفلية») from the Salla dashboard show |
| Footer phone number | The store's number from Salla is used if left empty |
| Store WhatsApp number | International form without + or leading zeros, such as 9665XXXXXXXX |
| Floating WhatsApp button | Shown only with a valid number, and never on the cart page |
| WhatsApp greeting | Text pre-filled in the chat, which the customer can edit |
| Address and commercial registration number | The registration number shows from Salla settings automatically if recorded there |
| Show store promises, and store promises | Up to 4. Only what the merchant writes is shown |
| City skyline above the bottom edge | Decoration of the Rukn footer |

The WhatsApp button accepts a number in international form or a `wa.me` link. **A local number starting with zero is not accepted**, so the button stays hidden rather than open the wrong chat.

## Mobile and responsive layout

- **A bottom bar** on small screens, with five tabs: Home, Search, Categories, Cart and Account.
- **An "Offers" tab in place of "Search":** a setting that opens the discounts page. Search stays at the top of the home page.
- **Sticky add-to-cart and quantity bar** at the bottom of the phone screen on the product page, above the bottom bar.
- **Respects the safe area** at the top and bottom of the screen, including inside the store's mobile app.
- **Phone-specific images:** several sections accept a separate phone image, such as the hero banner and the campaigns.

## Home page

Sections are added and ordered in the theme's customization page. Many Rukn sections have a "Show section" switch to hide them without losing their settings.

### Rukn Rawai Al Khaleej sections

| Section | Main settings |
| --- | --- |
| Home top: search and delivery location | Search placeholder, delivery location strip, barcode button, quick links (categories or custom, up to 10) |
| Hero banner | Up to 8 slides with computer and phone images, text colour, autoplay and its interval |
| Service strip | Up to 6 items with an icon, title and text |
| Shop by category | All categories or selected ones in order, a maximum count, an "All categories" tile |
| Campaign: banner and products | Computer and phone images, texts and a button, three styles, products from a category, offers, best sellers, newest or selected |
| Campaign list | Up to 10 campaigns, each with its own image, texts and products |
| Latest offers | Product source, sort order, discount percentage, slider or grid, columns on phone and computer |
| Ad cards | Up to 4 cards, one or two columns on phones |
| Discounts ending soon | Window in days, maximum count, countdown |
| Welcome screen | Logo, name and tagline, up to 3 images, categories, shop and login buttons |

### Luxury sections

| Section | Main settings |
| --- | --- |
| Luxury hero | Title and text, main, phone and accent images, two buttons |
| Shop by category (luxury) | Up to 8 categories with an image, title and link |
| Curated products (luxury) | Source: best sellers, newest, top rated, a category or selected; count; background |
| Store promises (luxury) | Up to 4 items |
| Brand story (luxury) | Image and its side, text and a button |
| Curated brands (luxury) | Up to 12 brands with a logo, name and link |

### General sections

| Section | Main settings |
| --- | --- |
| Enhanced animated images | Up to 10 slides with an image or video, texts and a button; contained width; autoplay |
| Animated images with text | Up to 10 slides with the same fields |
| Quick links | Custom links (up to 100) or selected categories, scroll arrows |
| Featured products | Up to 4 product tabs |
| Special offer and products | A discounted product shown prominently, with product tabs |
| Featured product and products | Tabs, each with its featured product |
| Animated products with a background | Background image (1233×500), title and text, products, "View all" link |
| Enhanced square images | Up to 5 images with a title, description and link |
| Brands | Grid or moving strip, speed, count, "View all brands" button |
| Custom testimonials | Up to 30 reviews with a name, photo, rating and text |
| Blog | Title and description, background colour, selected articles |

### Built-in Salla sections

The theme also enables these built-in Salla sections:

- Fixed banner
- Fixed products
- Products slider
- Photos slider
- Parallax background
- Testimonials
- Square photos
- Store features
- YouTube video

Some of them are redesigned by the theme: the products slider, the photos slider and fixed products.

### Product card settings

| Setting | Options |
| --- | --- |
| Product card shape | Vertical (default), horizontal |
| Product card image shape | Follow the image (default), square 1:1, landscape 4:3, portrait 3:4 |
| Image fit in the item list section | Cover, or the whole image (Contain) |
| Vertical layout in the fixed products box | On or off |
| Show the "All" button on the home page | On or off |

## Categories page

A dedicated page at `/categories`. The categories themselves come from your store's categories in Salla.

| Setting | What it does |
| --- | --- |
| Page title and short description | The default title is "Categories". The description hides if left empty |
| Show subcategories | A "Browse subcategories" row for every category that has subcategories |
| Ads | A list of ads: several show as a slider, a single one as a fixed banner |
| Rotate ads automatically, and ad duration | 3 to 15 seconds |
| Single banner | Used only when the ads list is empty |
| "Featured offers", "Best sellers" and "New arrivals" | Rows of real products. The offers row hides without discounts |
| Products from a category | Choose a category to show its products, or leave empty to hide the row |
| Brands page description | Shown on the brands page with the Rukn look |

## Products and the product page

| Setting | What it does |
| --- | --- |
| Breadcrumbs on the product page | On or off |
| Breadcrumbs on product listing pages | On or off |
| Enhanced add-to-cart notice | A message confirming the product was added |
| "Notify me when available" button on the card | For sold-out products |
| Sticky add-to-cart and quantity on phones | On or off |
| Product options in a collapsible panel | For products with more than two options, on the product page and in the cart |
| Show tags | On or off |
| Image fit in the product image slider | Cover, or the whole image (Contain) |

The product image gallery supports a full-screen view. YouTube videos embedded in a product description show as a thumbnail, and the player loads only when it is tapped.

## Cart

| Setting | What it does |
| --- | --- |
| Show "You may also like" below the cart | Real products from the store, excluding those in the cart. Nothing is added automatically |
| Suggestions source | Best sellers, new arrivals or offers |
| Payment, packaging and shipping texts | A reassurance strip that shows only what the merchant writes |

Removing a simple product from the cart shows a short note with an undo option.

## Customer account and login

- **The "My account" home page** (`/account/home`) shows cards for orders, wallet and wishlist, each opening its Salla page.
  - The wallet card shows only in stores that have wallets.
  - Loyalty points show only when the loyalty feature is enabled.
- **Login window image:** shown at the top of the login window with the Rukn look. The theme's own drawing is used if left empty.

## FAQ and troubleshooting

**The opening screen doesn't show.**

- Make sure it is on and its image is uploaded.
- It shows once per visit: close the browser tab and open the store again to see it.
- It doesn't show inside the mobile app.

**The WhatsApp button doesn't show.**

- Enter the number in international form without + or leading zeros, such as 9665XXXXXXXX.
- Make sure "Floating WhatsApp button" is on.
- The button never shows on the cart page.

**My store colour or font from Salla doesn't show.**

The Rukn Rawai Al Khaleej look uses its own colours and the Cairo font in place of the Salla settings. Choose the classic look to use your own colours.

**The "Discounts ending soon" section doesn't show.**

It needs discounted products whose discount has an end date in Salla, within the number of days set in the section.

**Barcode search doesn't find the product.**

- The scanner looks for the SKU, barcode, GTIN or MPN recorded for the product in Salla. A product without a code can't be found by scanning.
- The scanner needs camera permission from the browser.

**The "Choose delivery location" strip doesn't show.**

It shows only when the "Delivery location" feature is enabled in your Salla store settings.

**The header shows the classic look although "Rukn" is chosen.**

The Rukn header look works with the "Lite" layout only.

**A home page section doesn't show.**

- Make sure its "Show section" switch is on.
- Make sure the section has real data: products, categories or offers.

## Known limitations

- **The Rukn look replaces the store's colour and font** chosen in the Salla dashboard.
- **The Rukn header look** is available with the lite layout only.
- **Fonts are loaded from Google Fonts.**
- **Some sections depend on data or features in Salla:**
  - discount end dates for the discounts section;
  - product codes for barcode search;
  - the delivery location feature;
  - the loyalty feature;
  - wallets.
- **The barcode scanner** needs a camera and browser permission. In browsers without a built-in barcode reader, the theme loads its own reader only when the scanner is opened.
- **The WhatsApp button doesn't accept local numbers** starting with zero.
- **The categories page and the "My account" home page** are additions of the theme. The store's other pages (checkout, orders and others) come from Salla.

## Support

- **WhatsApp:** <https://wa.me/966507302137>
- When you get in touch, include your store link and a description of the problem, with a screenshot if you can.
