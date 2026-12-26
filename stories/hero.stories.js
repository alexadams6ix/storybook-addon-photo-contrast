const hero = (picture, extra = '') => `
  <section class="hero ${extra}" style="background-image: url(${picture})">
    <h1>A week by the water</h1>
    <p>Seven quiet rooms, one long jetty, and a boat you can borrow. Breakfast is on the terrace until eleven.</p>
  </section>`;

export default { title: 'Examples/Hero' };

/** The sky and the water behind the first letters are almost as light as the words. */
export const WhiteOnBrightWater = { render: () => hero('bay.jpg') };

/** The same photo. The shade under the words is what makes the difference. */
export const WithAShade = { render: () => hero('bay.jpg', 'shaded') };

/** A darker photo carries white words by itself. */
export const DarkPhoto = { render: () => hero('cabin.jpg') };
