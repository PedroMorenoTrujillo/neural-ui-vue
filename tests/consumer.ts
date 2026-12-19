import { NeuSelect, NeuTable, type NeuTableQuery } from '@neural-ui/vue';
import '@neural-ui/vue/style.css';

const query: NeuTableQuery<'city'> = {
  page: 0, pageSize: 10, sort: [], filters: null, search: ''
};
export { NeuSelect, NeuTable, query };
