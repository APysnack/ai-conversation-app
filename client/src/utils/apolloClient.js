import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from '@apollo/client';

const graphqlUrl =
  process.env.REACT_APP_GRAPHQL_URL ||
  (process.env.NODE_ENV === 'production' ? '/graphql' : 'http://localhost:3000/graphql');

const httpLink = new HttpLink({
  uri: graphqlUrl,
  credentials: 'include',
});

const authLink = new ApolloLink((operation, forward) => {
  return forward(operation);
});

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
  connectToDevTools: process.env.NODE_ENV === 'development',
});

export default client;
