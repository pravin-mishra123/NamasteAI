# Season-1 Inside the Mind of AI

## Episode-01 | Welcome to Namaste AI
 * Roadmap
   - Introduction, LLMs, Prompt Eng, AI for SDE, Tool, RAG, AI Agents, AI Eng, Project
 * Pre - requisites
   - Javascript / Python
   - Basic Node.Js
   - CRUD & APIs
   - Basic Git
   - React/Angular
   - Express
   - MongoDB / Postgres SQL / MSSQL
  --------------------------------------------------------------------
   - Machine Learning - Not necessory
   - Advance Python and it's packages - Not necessory
   - Statistics - Not necessory
   - Leanear Algebra - Not necessory
   - Advance Maths - Not necessory
   - Neural Networks - Not necessory

 * How to get the most out of this course ?
   - Notes - Make your own notes
   - Assignments
   - Community / Network
   - Time and patience 

 * How to Learn from this course
   - Don't Binge Watch
   - Code with me 
   - Pause videos and take notes
   - Do Assignments
   - Build Projects
  -------------------------------------------------------------
   - Experiments and be curious
   - Break things in chunks
   - Fix things
   - Figure out
   - Social Media and Help others

## Episode-02 | The Evolution of AI
  * Evolution of AI
  * What is Artificial Intelligence
   - https://aws.amazon.com/what-is/transformers-in-artificial-intelligence/
   - https://www.youtube.com/watch?v=WXuK6gekU1Y

    - 1950 - Can Machine Think
    - 1955 - John Mccarthy (Programmer)
    - 1986 - Synthetic Intelligence
     - https://www.opentrain.ai/glossary/synthetic-intelligence/

    - 1997 - IBM Developed Deep Blue

  * Rule Based AI (1950-1980)
  * Difference between Machine Learning and Deep Learning 
  * Computer Vision Revolution
  * Natural Language Processing (NLP)
  * Transformers (2017) -IMP
    - https://research.google/blog/transformer-a-novel-neural-network-architecture-for-language-understanding/
    - https://medium.com/@amanatulla1606/transformer-architecture-explained-2c49e2257b4c

  * Large Language Model
  * Generative AI (GenAI) - IMP

 - https://en.wikipedia.org/wiki/AI_winter

## Episode-03 | Does ChatGPT know or Does it Guess?

* Does ChatGPT know or does it guess?

* Isn't it just better version of Google Search?

## Episode-04 | The Secreat Language of LLMs
 * Which language LLMs understand?
 * What is Token ?
 * What is Tokenizer ?
   - Play with the tokenizer website to understand the token and charecters 
    https://platform.openai.com/tokenizer

    https://tiktokenizer.vercel.app/

 * Why Tokens Matters ?
 * Worde vs Characters vs Tokens
 * Which language used to generate tokens?
 * Which algorithms used to generate tokens IDs in AI ?
 * How the IDs Generation Process Works ?
 * Why models use subword tokenizations ?
 * Vocabulary & token IDs
 * What is tokenization fertility ?
 * How LLMs understand .......
   - Emogis
   - White spaces
   - Capital letters
   - Special Characters etc.

 * Special Tokens....
   - System instructions
   - Start of messages
   - End of Messages
   - Tools output
   - Retrival
   - Image a different tokens
   - Files / Text have different tokens

 * What is Context Window ?
   - https://en.wikipedia.org/wiki/Context_window
  
 * What happens when context window fills ?
 * Long Prompts != Better Results
 * Misconceptions people have..........
   - One token equal one word - No (subword tokenization)
   - Every Model uses the same tokenizer - No (every model can have different tokenizer)
   - Token IDs represnts meaning - No (It is just a number)
   - Oen visible emoji equal oen token - No (Not necessory)
   - A large vocabulary is always better - No (Not necessory)
   - Large context means perfact memory - No (Not necessory it comes with limit)
   - More tokens always produce a better answers - No (Not necessory)

## Episode-05 | How Machines Represnt Meaning
 * What is Vectorization in AI ?

 * How it works ?
   - Mathemetical Bridge
   - Capturining Meaning
   - Measuring Distance

 * Comman Use Cases
   - Sementic Search
   - Retrieval Augmented Generation (RAG)
   - Recommendation Systems
   - Image and Audio Recognitions

 * Comman Vectorization Techniques
   - One-Hot Encoding:
   - Bag-of-Words (BoW):
   - Term Frequency-Inverse Document Frequency (TF-IDF):
   - Word Embeddings:
   - Transformer Models

     `Go and Read More about Vectorization`
    - https://medium.com/ultimate-systems-design-and-building/understanding-vectorization-in-machine-learning-a-laymans-guide-6a26a49d64d1

    - https://datanorth.ai/blog/vectorization-in-ai-transforming-data-into-machine-understandable-representations

 * Embeddings (V.V.Imp)
   - An Embedding is a learn numerical representation of an item that captures usful relationships with other options

 * Embedding as Co-ordinates
 * Dimension in an embedding
 * Sementic Similarity
 * Cosine Similarity
 * How to calculate cosine Similarity
   `Go and Read More about`
   - https://www.learndatasci.com/glossary/cosine-similarity/
   - https://www.learndatasci.com/

 * To understand how close of embedding of each words and there dimensions then visit 
   - https://projector.tensorflow.org/

 * Token Embeddings vs Text Embeddings
 * Static vs Contextual Meaning 
 * How Modern LLMs handle context [Contextualization]
 * Bias in Embeddings 
 * Embeddings in Sementic Search
 * Famous Research Paper `Attention Is All You Need` published by Google
   - https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf

## Episode-06 | The Computational Brain of Machine
* Who Invented Transformer Architecture
  - The Transformer architecture was introduced in 2017 by a team of eight google researcher
  Who Co-authored the seminal paper " Attention Is All You Need"
* "Attention Is All You Need"
  - https://proceedings.neurips.cc/paper_files/paper/2017/file/3f5ee243547dee91fbd053c1c4a845aa-Paper.pdf

* Transefer architecture work flow
  - Token Embedding > Positional Embedding > Layer Normalization (Multiple times) > Multi-Head, Causal self-attention > Layer Normalization > Feed forword Network > Layer Normalization > Liner > Softmax

* RNNs and LSTMs

* Feed Forword Neural Network (FNN)
  - https://en.wikipedia.org/wiki/Feedforward_neural_network
  - https://medium.com/@sasirekharameshkumar/deep-learning-basics-part-10-feed-forward-neural-networks-ffnn-93a708f84a31

* What is Logits ?
  - https://en.wikipedia.org/wiki/Logit

* What is Softmax ?
  - https://en.wikipedia.org/wiki/Softmax_function

* LLM Visualization application and creator
  - Creator : https://bbycroft.net/
  - LLM Visualization tool : https://bbycroft.net/llm

## Episode-07 | Sharping the Brain
* Difference between trained and untrained neural network

* How Neural Network Getting Trained ?
* What does "Learning" Actually means for Machine 
* What is Parameter/Weight in the Neural Network?
  - Does Parameter store knowledge?
  - How is it related to Training Data?

* Explain Forword Pass in Neural Network
* How to Adjust the number ? How much to adjust the number ? (important)
* Explain Loss Function
* Explain Backpropagation 
* Explain Gradient in detail
  - Does Backpropagation fix the weight?
* Which algorithm use the gradient to update the weight/parameter?
  - Algorithm - Gradient Descent
  - Read this blog : https://medium.com/@dancerworld60/optimizers-part-1-gradient-descent-and-its-variants-d11dac1d6b2
  - https://medium.com/@anmoltalwar/gradient-descent-72b8d138cabe
  - Core components :-  
    - Loss function -> Gradient -> Learning Rate
  - Main Types:-
    - Batch Gradient Descent
    - Stochastic Gradient Descent
    - Mini Batch Gradient Descent

* What are the Challenges
  - Learning rate too Small :- Training take forever
  - Learning rate too Large :- The algorith overshoots the minimum and fails to coverage.
  - Local Minima or Saddle Points: The System can get stuck where the slop is flat.

* Whole Process :- 
  - Sample Data/Inputs -> Forword Pass -> Calculate Loss -> Backpropagation -> Gradient Descent (Optimizer) -> Better Model

  - "You keep doing this again an again and again for a huge an huge amount of traning Data

## Episode-08 | From a Base Model to an AI Assistant
* Common Crawl
  - About Comman Crawl - https://en.wikipedia.org/wiki/Common_Crawl
  - https://dev.to/extractdata/inside-common-crawl-the-dataset-behind-ai-models-and-its-real-world-limits-2eo2
  - Website - https://commoncrawl.org/
  - Common Crawl Github - https://github.com/commoncrawl

* FineWeb - FineWeb is a massive opensource data set created by Hugging face designed for pretraing LLMs
  - Hugging Face
    - https://huggingface.co/spaces/HuggingFaceFW/blogpost-fineweb-v1
    - https://medium.com/@zcking/fineweb-the-new-pile-for-llms-db72f286f6b5
    - https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu
    - https://huggingface.co/datasets/HuggingFaceFW/fineweb-2

* Base Model
* Post Training (IMP)
* Superwised Fine Tuning (SFT)
* Instructions Training 
* Knowledge of self is hard coded
* Conversation Formatting
  - System
  - User
  - Assistant
* Human Preferences
  - Generator vs Discriminator/Evaluation Gap
* What is Reward Model (IMP) ?
  - How does Reward Model Learn ?

* Reinforcement Learning with human feedback (RLHF) - IMP
  * What is Reinforcement Learning?
    - https://en.wikipedia.org/wiki/Reinforcement_learning
    - https://www.geeksforgeeks.org/machine-learning/what-is-reinforcement-learning/
    - Key Parts of Reinforrcement Learning 
    - Key Concepts and approaches 
    - Common Application
  
* What do we get out of Post training
* What is Lossy Simulation of human preferences
* What is Reward Hacking ?
* Good Harts - Low Intution
* Knowledge vs Behaviour
* Difference between Training and Post Training 

## Episode-09 | Can AI Really think?
  * What is Thinking/Reasoning ?
    - Difference between thinking and reasoning
    - Difference between Direct generation and Reasoning oriented generation
      - https://namastedev.com/topics/can-ai-really-think/what-is-reasoning-oriented-generation

  * What is reasoning model?
    - DeepSeek-R1 Model 
      - Research Paper - https://arxiv.org/pdf/2501.12948
    - List of all reasoning model
  * What is Intermediate Reasoning?
    - https://namastedev.com/topics/can-ai-really-think/how-do-reasoning-models-perform-intermediate-computations-during-inference

  * Chain of thought
    - https://arxiv.org/pdf/2201.11903

  * More computation during inference helps
    - Inference = Prompt -> Forword Pass -> Answer
    - Training Time Compute + Inference Time Compute
    - More Tokens !== More Intelligence

  * How do we teach model to reason ?
    - Answer is -> Reinforcement Learning 
  * Reinforcement Learning for verrifiable tasks
  * RLVR - Reinforcement Learning with verifiable Rewards (IMP)
  * Three types of evaluation 
    - Deterministic evaluater
    - Human Evaluator
    - Model Evaluator
  * LLMs as a Judge
  * What is Tree of thoughts?
  * What is Graph of thoughts?
  * Visible reasoning is not necessorly faithful
  * Why some systems do not expose raw reasoning traces
  * Limit of Reasoning Model

    

