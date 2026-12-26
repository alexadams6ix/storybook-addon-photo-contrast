const card = (picture, place, price) => `
  <article class="card">
    <img src="${picture}" alt="">
    <b>${place}</b><i>${price}</i>
    <p>This line stands on white, so the accessibility addon of Storybook judges it, and not this one.</p>
  </article>`;

export default { title: 'Examples/Cards' };

/** The name of the place stands on the photo. The price has a solid ground of its own. */
export const Places = { render: () => `<div class="cards">${card('bay.jpg', 'Harbour house', '$140')}${card('cabin.jpg', 'Lake cabin', '$95')}${card('coffee.jpg', 'Coffee farm', '$80')}</div>` };
