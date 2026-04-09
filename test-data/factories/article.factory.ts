import { faker } from '@faker-js/faker';

export class ArticleFactory {
    static newArticle(): { title: string; body: string; tags: string[] } {
        return {
            title: faker.lorem.sentence(),
            body: faker.lorem.paragraphs(2),
            tags: [faker.word.noun(), faker.word.noun()],
        };
    }
}
