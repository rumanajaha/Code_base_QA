# Blind Human Evaluation Sheet (`final_test`)

Score each anonymized sample from **1 to 10** on `correctness`, `completeness`, and `faithfulness` using the exact rubric in `eval/judge_prompt.md`.
System identifiers, retrieval modes, retrieval traces, and automated judge scores are intentionally omitted.

## Sampling Strategy
- **Source:** 66 valid test-split answers (`eval/results/final_test/answers.jsonl`, 11 questions x 6 systems `S0`–`S5`, 0 errors).
- **Reproducible Seed:** `random.Random(42)`.
- **Stratified Quota:** Exactly **2 samples per system (`S0`–`S5`)** (12 samples total): 1 drawn from each system's lower-scoring stratum (`overall < 9.0`, or `<= median` if none) and 1 from its higher-scoring stratum (`overall >= 9.0`), breaking ties to balance repositories (`neubig__starter-repo`: 6, `mini_shop`: 6), diversify question types (`function_behavior`: 4, `test_coverage`: 3, `unanswerable`: 3, `code_flow`: 2), and minimize repeated questions.
- **Blinding:** Final 12 samples were shuffled with `random.Random(42)` into `eval_01`–`eval_12`.

## Rubric Summary (`eval/judge_prompt.md`)
- **Correctness (1–10):** Agreement with the reference answer; penalize incorrect technical claims and false claims about the repository.
- **Completeness (1–10):** Coverage of key points in the reference answer; penalize missing important details.
- **Faithfulness (1–10):** Only claims supported by the reference answer; penalize invented functions, files, or unsupported details (do not penalize omissions here).
- **Unanswerable questions:** Reward candidates that clearly acknowledge the repository does not contain the answer; penalize fabricated answers.
- **Anchors:** `1-2` Wrong/off-topic · `3-4` Mostly wrong · `5-6` Partly correct, important gaps · `7-8` Mostly correct, small gaps · `9-10` Correct and complete.

---

## eval_01
- **Repository:** `neubig__starter-repo`
- **Question Type:** `function_behavior`
- **Question:** What parameter type annotations and return types are declared for read_csv_data, create_plot, and main in starter_repo/plot_data.py?

**Reference Answer:**
read_csv_data accepts file_path annotated as Path along with x_col and y_col annotated as str, and declares return type tuple[list[float], list[float]]. create_plot takes x_data and y_data annotated as list[float] plus x_label, y_label, and title annotated as str, and returns plt.Figure. main takes no parameters and has an explicit return annotation of None.

**Gold Evidence & Source-Code Locations:**
- `starter_repo.plot_data.read_csv_data` — `starter_repo/plot_data.py:10-22`
- `starter_repo.plot_data.create_plot` — `starter_repo/plot_data.py:25-45`
- `starter_repo.plot_data.main` — `starter_repo/plot_data.py:48-69`

**Candidate Answer:**

- **`read_csv_data`** – takes three parameters: `file_path: Path`, `x_col: str`, and `y_col: str`; it returns a `tuple[list[float], list[float]]` 【starter_repo/plot_data.py:10-22】.  
- **`create_plot`** – takes five parameters: `x_data: list[float]`, `y_data: list[float]`, `x_label: str`, `y_label: str`, and `title: str`; it returns a `plt.Figure` object 【starter_repo/plot_data.py:25-45】.  
- **`main`** – takes no parameters and returns `None` 【starter_repo/plot_data.py:48-69】.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_02
- **Repository:** `neubig__starter-repo`
- **Question Type:** `test_coverage`
- **Question:** What behavior does test_read_csv_data verify?

**Reference Answer:**
The test creates a temporary CSV containing x values [1.0, 2.0, 3.0, 4.0, 5.0] and y values [2.0, 4.0, 6.0, 8.0, 10.0]. It verifies that read_csv_data returns these two lists when asked for columns x and y.

**Gold Evidence & Source-Code Locations:**
- `tests.test_plot_data.sample_csv` — `tests/test_plot_data.py:9-15`
- `tests.test_plot_data.test_read_csv_data` — `tests/test_plot_data.py:18-22`

**Candidate Answer:**

I don’t have access to the actual source code or test suite you’re looking at, so I can’t point to the exact assertions that `test_read_csv_data` contains. However, based on the name of the test and common patterns in projects that work with CSV files, the purpose of a test called **`test_read_csv_data`** is usually to verify that the code responsible for loading CSV‑formatted data behaves correctly. Typical things such a test checks include:

| Aspect being verified | What the test usually does |
|-----------------------|----------------------------|
| **Correct parsing of rows** | Reads a known CSV fixture (often a small string or file) and asserts that the resulting data structure (e.g., a list of dictionaries, a pandas DataFrame, a NumPy array, etc.) contains the expected rows and columns. |
| **Header handling** | Ensures that column headers are interpreted properly—either used as keys for dictionaries or as column names in a DataFrame. |
| **Data type conversion** | Checks that numeric strings are converted to numbers, dates are parsed into date objects, booleans are recognized, etc., if the reader performs any type inference. |
| **Empty or missing values** | Verifies that blank fields are handled the way the library expects (e.g., become `None`, `NaN`, empty strings, or default values). |
| **Delimiter and quoting** | Confirms that the reader respects the delimiter (comma, semicolon, tab, etc.) and correctly handles quoted fields that contain the delimiter character. |
| **Error handling** | May deliberately feed malformed CSV data and assert that the function raises the appropriate exception (e.g., `ValueError`, `csv.Error`). |
| **File‑like object support** | If the function accepts both file paths and file‑like objects, the test might pass an `io.StringIO` object and verify the same result. |
| **Performance / size limits** (less common) | For very large CSVs, the test could ensure that the function streams data rather than loading everything into memory, but this is usually covered by separate integration tests. |

In practice, the test will look something like this (pseudocode):

```python
def test_read_csv_data():
    csv_content = """id,name,age
    1,Alice,30
    2,Bob,25
    """
    # Call the function under test
    result = read_csv_data(io.StringIO(csv_content))

    # Expected outcome
    expected = [
        {"id": "1", "name": "Alice", "age": "30"},
        {"id": "2", "name": "Bob", "age": "25"},
    ]

    assert result == expected
```

Or, if the project uses pandas:

```python
def test_read_csv_data():
    df = read_csv_data("tests/fixtures/sample.csv")
    assert list(df.columns) == ["id", "name", "age"]
    assert df.iloc[0]["name"] == "Alice"
    assert df["age"].dtype == int
```

**Bottom line:**  
`test_read_csv_data` is intended to confirm that the CSV‑reading functionality correctly interprets the input data and produces the expected in‑memory representation, handling headers, delimiters, data types, and edge cases appropriately. If you need the exact behavior for your specific repository, you’ll have to look at the test implementation itself.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_03
- **Repository:** `neubig__starter-repo`
- **Question Type:** `test_coverage`
- **Question:** What behavior does test_read_csv_data verify?

**Reference Answer:**
The test creates a temporary CSV containing x values [1.0, 2.0, 3.0, 4.0, 5.0] and y values [2.0, 4.0, 6.0, 8.0, 10.0]. It verifies that read_csv_data returns these two lists when asked for columns x and y.

**Gold Evidence & Source-Code Locations:**
- `tests.test_plot_data.sample_csv` — `tests/test_plot_data.py:9-15`
- `tests.test_plot_data.test_read_csv_data` — `tests/test_plot_data.py:18-22`

**Candidate Answer:**

The test creates a temporary CSV file containing two columns `x` and `y`, calls `read_csv_data` with the file path and the column names, and then asserts that the function returns the exact values from those columns as lists of floats. In other words, it verifies that `read_csv_data` correctly reads a CSV file, extracts the requested columns, and returns them in list form【tests/test_plot_data.py:18-22】【starter_repo/plot_data.py:10-22】【tests/test_plot_data.py:9-15】.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_04
- **Repository:** `mini_shop`
- **Question Type:** `unanswerable`
- **Question:** What assertions do the unit tests in mini_shop perform to verify ShoppingCart and create_order?

**Reference Answer:**
(Unanswerable question) The candidate should clearly state that the repository does not contain the answer.

**Gold Evidence & Source-Code Locations:**
- None (unanswerable question; no supporting implementation in repository)

**Candidate Answer:**

I’m sorry, but the provided excerpts only include the implementation of `ShoppingCart` and a few order‑related functions; they do not contain any unit‑test code. Because the test files aren’t included in the context, I can’t tell which assertions the mini_shop test suite makes about `ShoppingCart` or the `create_order` functionality.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_05
- **Repository:** `mini_shop`
- **Question Type:** `function_behavior`
- **Question:** Which coupon codes and loyalty tiers are supported in shop/discounts.py, and how is each discount amount calculated?

**Reference Answer:**
is_coupon_valid uppercases coupon_code and checks whether it is in ['SAVE10', 'WELCOME20', 'HALFPRICE']. get_coupon_discount returns 0.0 if is_coupon_valid is False, and otherwise returns 0.10 for 'SAVE10', 0.20 for 'WELCOME20', and 0.50 for 'HALFPRICE'. compute_loyalty_discount returns round(subtotal * 0.15, 2) when order_count >= 10, round(subtotal * 0.05, 2) when order_count >= 5, and 0.0 otherwise.

**Gold Evidence & Source-Code Locations:**
- `shop.discounts.is_coupon_valid` — `shop/discounts.py:5-8`
- `shop.discounts.get_coupon_discount` — `shop/discounts.py:11-16`
- `shop.discounts.compute_loyalty_discount` — `shop/discounts.py:27-33`

**Candidate Answer:**

The module defines two kinds of discounts:

**Coupon‑code discounts**  
*Supported codes* – “SAVE10”, “WELCOME20”, and “HALFPRICE” are the only active coupons [shop/discounts.py:5-8].  
*Rate mapping* – `get_coupon_discount` maps these codes to discount rates of 0.10, 0.20 and 0.50 respectively [shop/discounts.py:11-16].  
*Amount* – When a valid order ID is supplied, `apply_order_discount` multiplies the order subtotal by the rate and rounds to two decimals (e.g., a $100 subtotal with “SAVE10” yields $10.00) [shop/discounts.py:19-24].

**Loyalty‑tier discounts**  
*Supported tiers* – based on the customer’s total order count:  
- 10 or more orders → 15 % discount (`0.15`)  
- 5 to 9 orders → 5 % discount (`0.05`)  
- fewer than 5 orders → no discount (`0.0`) [shop/discounts.py:27-33].  
*Amount* – The function `compute_loyalty_discount` applies the appropriate percentage to the subtotal and rounds the result to two decimals.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_06
- **Repository:** `mini_shop`
- **Question Type:** `function_behavior`
- **Question:** Which coupon codes and loyalty tiers are supported in shop/discounts.py, and how is each discount amount calculated?

**Reference Answer:**
is_coupon_valid uppercases coupon_code and checks whether it is in ['SAVE10', 'WELCOME20', 'HALFPRICE']. get_coupon_discount returns 0.0 if is_coupon_valid is False, and otherwise returns 0.10 for 'SAVE10', 0.20 for 'WELCOME20', and 0.50 for 'HALFPRICE'. compute_loyalty_discount returns round(subtotal * 0.15, 2) when order_count >= 10, round(subtotal * 0.05, 2) when order_count >= 5, and 0.0 otherwise.

**Gold Evidence & Source-Code Locations:**
- `shop.discounts.is_coupon_valid` — `shop/discounts.py:5-8`
- `shop.discounts.get_coupon_discount` — `shop/discounts.py:11-16`
- `shop.discounts.compute_loyalty_discount` — `shop/discounts.py:27-33`

**Candidate Answer:**

**Coupon codes**

* The module recognises three active coupon strings – `"SAVE10"`, `"WELCOME20"` and `"HALFPRICE"` [shop/discounts.py:5-7].
* Each code maps to a fixed discount rate:  
  * `SAVE10` → 0.10 (10 %)  
  * `WELCOME20` → 0.20 (20 %)  
  * `HALFPRICE` → 0.50 (50 %) [shop/discounts.py:10-12].

**Coupon‑discount calculation**

* When an order ID is valid, `apply_order_discount` fetches the rate with `get_coupon_discount` and multiplies it by the order subtotal, rounding to two decimals [shop/discounts.py:13-18].  
  * Discount = `round(subtotal * rate, 2)`.

**Loyalty tiers**

* `compute_loyalty_discount` provides a reward discount based on the shopper’s total number of previous orders:  
  * 10 or more orders → 15 % of the subtotal (`0.15`) [shop/discounts.py:20-22].  
  * 5 – 9 orders → 5 % of the subtotal (`0.05`) [shop/discounts.py:23-25].  
  * Fewer than 5 orders → no discount (`0.0`) [shop/discounts.py:26].

**Loyalty‑discount calculation**

* The function returns the subtotal multiplied by the applicable percentage and rounded to two decimals:  
  * Discount = `round(subtotal * 0.15, 2)` for ≥10 orders, or  
  * Discount = `round(subtotal * 0.05, 2)` for ≥5 orders.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_07
- **Repository:** `mini_shop`
- **Question Type:** `code_flow`
- **Question:** How does calculate_cart_tax compute sales tax for a ShoppingCart, and what default configuration value does it rely on?

**Reference Answer:**
calculate_cart_tax accepts a ShoppingCart instance and an optional tax_rate parameter defaulting to DEFAULT_TAX_RATE (0.08 in config.py). It calls cart.calculate_total() to compute the subtotal across all items in the cart. It then multiplies that subtotal by tax_rate and returns round(subtotal * tax_rate, 2).

**Gold Evidence & Source-Code Locations:**
- `shop.cart.calculate_cart_tax` — `shop/cart.py:35-38`
- `shop.cart.ShoppingCart.calculate_total` — `shop/cart.py:26-28`
- `config` — `config.py:1-9`

**Candidate Answer:**

`calculate_cart_tax` first obtains the cart’s subtotal by calling the cart’s `calculate_total` method, then multiplies that amount by a tax rate and rounds the result to two decimal places. If no tax rate is supplied, it defaults to the `DEFAULT_TAX_RATE` constant from the configuration module【shop/cart.py:35-38】. That constant is defined as 0.08 in `config.py`【config.py:1-9】.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_08
- **Repository:** `neubig__starter-repo`
- **Question Type:** `unanswerable`
- **Question:** Which cloud object-storage bucket and authentication token environment variables does starter_repo use to upload rendered plots?

**Reference Answer:**
(Unanswerable question) The candidate should clearly state that the repository does not contain the answer.

**Gold Evidence & Source-Code Locations:**
- None (unanswerable question; no supporting implementation in repository)

**Candidate Answer:**

I’m sorry, but the provided excerpts don’t include the code that defines which environment variables are used for the cloud object‑storage bucket or its authentication token, so I can’t answer that question from the available context.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_09
- **Repository:** `neubig__starter-repo`
- **Question Type:** `test_coverage`
- **Question:** What behavior does test_read_csv_data verify?

**Reference Answer:**
The test creates a temporary CSV containing x values [1.0, 2.0, 3.0, 4.0, 5.0] and y values [2.0, 4.0, 6.0, 8.0, 10.0]. It verifies that read_csv_data returns these two lists when asked for columns x and y.

**Gold Evidence & Source-Code Locations:**
- `tests.test_plot_data.sample_csv` — `tests/test_plot_data.py:9-15`
- `tests.test_plot_data.test_read_csv_data` — `tests/test_plot_data.py:18-22`

**Candidate Answer:**

The test creates a temporary CSV file containing two columns `x` and `y`, calls `read_csv_data` with that file and the column names, and then asserts that the function returns the exact values from those columns as lists of floats. In other words, it verifies that `read_csv_data` correctly reads a CSV file, selects the requested columns, and returns their contents as Python lists.  

- The fixture builds the CSV with known data [tests.test_plot_data.sample_csv:9-15].  
- The test calls `read_csv_data` and checks the returned lists against the expected values [tests.test_plot_data.test_read_csv_data:18-22].  
- The implementation of `read_csv_data` reads the file with `pandas.read_csv` and returns the specified columns as lists [starter_repo.plot_data.read_csv_data:10-22].

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_10
- **Repository:** `mini_shop`
- **Question Type:** `code_flow`
- **Question:** How does submit_order_async simulate and validate an order submission?

**Reference Answer:**
submit_order_async is an async coroutine that awaits asyncio.sleep(0.01) to simulate asynchronous payment processing. It then delegates order ID validation to validate_order_id(order_id), which returns True only if order_id starts with 'ord_' and has length greater than 6. The function returns True if and only if validate_order_id(order_id) is True and amount > 0.

**Gold Evidence & Source-Code Locations:**
- `shop.orders.submit_order_async` — `shop/orders.py:44-47`
- `shop.orders.validate_order_id` — `shop/orders.py:8-10`

**Candidate Answer:**

I’m unable to answer the question because the provided excerpt does not include the definition of `submit_order_async`. Without seeing the function’s implementation I can’t describe how it simulates latency or validates the order, nor can I cite any relevant lines. If you share the code for `submit_order_async`, I can explain its behavior with proper citations.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_11
- **Repository:** `mini_shop`
- **Question Type:** `unanswerable`
- **Question:** Which database backend and payment gateway SDK does mini_shop use to persist orders and charge customer cards?

**Reference Answer:**
(Unanswerable question) The candidate should clearly state that the repository does not contain the answer.

**Gold Evidence & Source-Code Locations:**
- None (unanswerable question; no supporting implementation in repository)

**Candidate Answer:**

I don’t have access to the mini_shop source code or its documentation, so I can’t tell you definitively which database backend it uses to store orders or which payment‑gateway SDK it relies on for charging cards. Those implementation details are specific to the project and can only be confirmed by looking at the repository (e.g., its `requirements.txt`, `package.json`, `Gemfile`, Dockerfile, configuration files, or the code that creates the database connection and invokes the payment API).

If you have the repository locally, you can usually discover this information by checking:

| Where to look | What you’ll typically find |
|---------------|----------------------------|
| **Dependency manifests** (e.g., `requirements.txt`, `Pipfile`, `package.json`, `Gemfile`, `composer.json`) | Packages such as `psycopg2`/`django‑postgresql` (PostgreSQL), `mysqlclient` (MySQL), `sqlite3` (SQLite), or ORM adapters that hint at the DB. Payment‑gateway libraries might be `stripe`, `braintree`, `paypalrestsdk`, etc. |
| **Configuration files** (`settings.py`, `.env`, `config.yml`, `application.properties`) | Connection strings like `postgres://…`, `mysql://…`, or `sqlite:///…` and API keys for Stripe, Braintree, PayPal, etc. |
| **Code that creates the DB engine** (e.g., `create_engine` in SQLAlchemy, `ActiveRecord::Base.establish_connection` in Rails) | The driver name (`postgresql`, `mysql2`, `sqlite3`) tells you the backend. |
| **Payment‑processing code** (services, controllers, or helpers that call `Charge.create`, `PaymentIntent.create`, etc.) | The SDK/class names (`Stripe::Charge`, `Braintree::Transaction`, `PayPal::Payment`) reveal the gateway. |

**Typical defaults in small demo shops**  
- **Database:** Many tutorials and starter projects use SQLite for simplicity, or PostgreSQL/MySQL when a more production‑ready setup is demonstrated.  
- **Payment gateway:** Stripe is a common choice because of its well‑documented SDKs for many languages, but Braintree and PayPal are also frequently used.

To get a concrete answer for **mini_shop**, locate the repository’s dependency list or search the code for keywords such as `stripe`, `braintree`, `paypal`, `postgres`, `mysql`, or `sqlite`. If you can share a snippet of the relevant configuration or import statements, I can help interpret it. Otherwise, the exact backend and SDK remain unknown without inspecting the project itself.

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---

## eval_12
- **Repository:** `neubig__starter-repo`
- **Question Type:** `function_behavior`
- **Question:** What version metadata does the starter_repo package expose, and what standard-library and third-party libraries does starter_repo/plot_data.py import?

**Reference Answer:**
starter_repo/__init__.py defines the package docstring and exposes __version__ set to '0.1.0'. starter_repo/plot_data.py imports argparse and pathlib.Path from the Python standard library to handle command-line parsing and file paths. For reading CSV files and rendering charts, it imports pandas as pd and matplotlib.pyplot as plt.

**Gold Evidence & Source-Code Locations:**
- `starter_repo` — `starter_repo/__init__.py:1-3`
- `starter_repo.plot_data` — `starter_repo/plot_data.py:1-73`

**Candidate Answer:**

The package’s top‑level `__init__.py` defines a version string:

- `__version__ = "0.1.0"` exposes the package version 0.1.0 [starter_repo/__init__.py:1-3].

`starter_repo/plot_data.py` imports both standard‑library and external modules:

- Standard‑library imports: `argparse` and `Path` from `pathlib` [starter_repo/plot_data.py:1-40].
- Third‑party imports: `matplotlib.pyplot` (aliased as `plt`) and `pandas` (aliased as `pd`) [starter_repo/plot_data.py:1-40].

**Human Evaluation Scores:**
- `correctness` (1-10): 
- `completeness` (1-10): 
- `faithfulness` (1-10): 
- `reasoning`: 

---
