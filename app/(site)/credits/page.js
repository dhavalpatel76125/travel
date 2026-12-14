/* eslint-disable @next/next/no-img-element */

export const metadata = {
  title: "Photograph credits",
  description: "Authors, licences and sources of the photographs used on this site.",
};

// From public/img/credits.json (the files were renamed after the download).
const PHOTOS = [
  {
    id: "f30485574",
    file: "expressway",
    alt: "The Ahmedabad–Vadodara expressway, with blue direction signs over the road",
    usedFor: "Home page, top photograph",
    title: "NE1 View",
    author: "KuwarOnline",
    licence: "CC BY-SA 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    page: "https://commons.wikimedia.org/wiki/File:NE1_View.jpg",
  },
  {
    id: "f129250771",
    file: "rajkot",
    alt: "Rooftops of Rajkot seen from above",
    usedFor: "Home page, Rajkot stop",
    title: "Rajkot from a kite",
    author: "KAP Jasa",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Rajkot_from_a_kite.jpg",
  },
  {
    id: "f79280864",
    file: "ahmedabad",
    alt: "Sabarmati riverfront and bridge in Ahmedabad",
    usedFor: "Home page, Ahmedabad stop",
    title: "Sabarmati River Front - Ahmedabad, India",
    author: "Emmanuel DYAN",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    page: "https://commons.wikimedia.org/wiki/File:Sabarmati_River_Front_-_Ahmedabad,_India.jpg",
  },
  {
    id: "f18889920",
    file: "vadodara",
    alt: "Laxmi Vilas Palace in Vadodara",
    usedFor: "Home page, Vadodara stop",
    title: "Laxmi Vilas Palace - Vadodara",
    author: "Emmanuel DYAN",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    page: "https://commons.wikimedia.org/wiki/File:Laxmi_Vilas_Palace_-_Vadodara.jpg",
  },
  {
    id: "f39481061",
    file: "surat",
    alt: "Tapi riverfront promenade in Surat",
    usedFor: "Home page, Surat stop",
    title: "Riverfront surat",
    author: "Rahul Bhadane",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    page: "https://commons.wikimedia.org/wiki/File:Riverfront_surat.jpg",
  },
];

export default function CreditsPage() {
  return (
    <div className="wrap py-16 lg:py-24">
      <h1 className="h1">Photograph credits</h1>
      <p className="lead mt-5 max-w-2xl text-muted">
        The photographs on this site come from Wikimedia Commons. They were cropped and resized for the web and are used
        under the licences below.
      </p>

      <ul className="mt-12 divide-y divide-line border-y border-line">
        {PHOTOS.map((photo) => (
          <li key={photo.id} className="grid gap-5 py-8 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-center sm:gap-8">
            <div className="photo-frame aspect-[16/10] rounded-md bg-surface">
              <img
                src={`/img/${photo.file}-500.webp`}
                srcSet={`/img/${photo.file}-500.webp 500w, /img/${photo.file}-960.webp 960w`}
                sizes="(min-width: 640px) 220px, calc(100vw - 40px)"
                width="500"
                height="313"
                loading="lazy"
                decoding="async"
                alt={photo.alt}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h2 className="h3">{photo.title}</h2>
              {/* Rows are 45px tall so each link's tap area (py-2.5) fills its row without overlapping the next. */}
              <dl className="mt-2 grid grid-cols-[88px_minmax(0,1fr)] gap-x-4 [&>*]:py-2.5">
                <dt className="text-muted">Author</dt>
                <dd>{photo.author}</dd>
                <dt className="text-muted">Licence</dt>
                <dd>
                  <a className="link -my-2.5 inline-block py-2.5" href={photo.licenceUrl}>
                    {photo.licence}
                  </a>
                </dd>
                <dt className="text-muted">Source</dt>
                <dd>
                  <a className="link -my-2.5 inline-block py-2.5" href={photo.page}>
                    Wikimedia Commons file page<span className="sr-only">: {photo.title}</span>
                  </a>
                </dd>
                <dt className="text-muted">Used for</dt>
                <dd>{photo.usedFor}</dd>
              </dl>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
