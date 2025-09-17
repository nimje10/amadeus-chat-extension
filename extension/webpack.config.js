const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  mode: 'production',
  entry: {
    'popup/popup': path.resolve(__dirname, 'popup/popup.ts'),
    'content': path.resolve(__dirname, 'content/content.ts'),
    'background': path.resolve(__dirname, 'background/background.ts'),
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: [
          {
            loader: 'ts-loader',
            options: {
              configFile: path.resolve(__dirname, 'tsconfig.json'),
              transpileOnly: true,
            },
          },
        ],
        exclude: /node_modules/,
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        { 
          from: path.resolve(__dirname, 'manifest.json'),
          to: path.resolve(__dirname, 'dist')
        },
        { 
          from: path.resolve(__dirname, 'popup/index.html'),
          to: path.resolve(__dirname, 'dist/popup')
        },
        { 
          from: path.resolve(__dirname, 'content/content.css'),
          to: path.resolve(__dirname, 'dist/content')
        }
      ],
    }),
  ],
}; 