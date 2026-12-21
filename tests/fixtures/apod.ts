import { sourceFixture, test as base, type Fixture } from "../e2e/support/fixtures";
import { json, type Response } from "../e2e/support/sources";

export { json };

export const imageArticle = {
  date: "2026-12-05",
  title: "The Pinwheel Galaxy (M101)",
  media_type: "image",
  permalink: "https://science.nasa.gov/image-article/pinwheel/",
  hdurl: "https://assets.science.nasa.gov/pinwheel.jpg",
  alt: "A spiral galaxy in a field of stars.",
  explanation: "<strong>Explanation:</strong> M101 is a <a href=\"https://science.nasa.gov\">spiral galaxy</a> in Ursa Major.",
};

type ApodReply = Response | ((url: string) => Response);

export const test = base.extend<{ apod: Fixture<string, ApodReply> }>({
  apod: async ({ app }, runTest) => {
    const pathAndQuery = ({ url }: { url: URL }) => url.pathname + url.search;
    const fixture = sourceFixture(app, "/apod-basic/", pathAndQuery);
    fixture.reply(json([imageArticle]));
    await runTest({
      url: fixture.url,
      get requests() { return fixture.requests; },
      reply: (next) => fixture.reply(typeof next === "function" ? (url) => next(pathAndQuery({ url })) : next),
    });
  },
});
